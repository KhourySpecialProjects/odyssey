/*
Makes badge options for published droplets that have no badge yet (ODY-1045).
To run, from frontend/:
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/backfill.ts generate --dry-run
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/backfill.ts generate --droplet 123 --yes
Needs NEXT_PUBLIC_STRAPI_API_URL and STRAPI_ACCESS_TOKEN, plus ANTHROPIC_API_KEY to generate.
*/
import fs from "node:fs";
import path from "node:path";
import {
  getBadgeOptions,
  getPickedBadges,
  storeBadgeOptions,
} from "@/lib/requests/droplet-badge";
import { fetchAPI } from "@/lib/utils";
import {
  emptyState,
  parseBackfillArgv,
  planGeneration,
  reviewIneligible,
  renderPicks,
  runDirName,
  runPool,
  selectTargets,
  summarize,
  toBadgeDroplet,
  toOptionInput,
  type DropletState,
  type RawDroplet,
  type RunState,
} from "./backfill-lib";
import { confirmSpend } from "./cli";
import { badgeCss, renderPreview, type PreviewResult } from "./render";

const HELP = `Usage: backfill.ts generate [--droplet <id> ...] [--limit <n>] [--as-user <id>]
                            [--regenerate] [--dry-run] [--yes] [--concurrency <1-4>]
Saves badge options for published droplets with no badge, then writes review.html
and picks.txt to scripts/badges/runs/backfill-<host>/. Picks nothing.`;

const CHUNK = 100;
const DEADLINE_MS = 90_000;
const FIELDS = [
  "name",
  "description",
  "status",
  "isHidden",
  "inReview",
  "originalDropletId",
];
const POPULATE = {
  authorized_users: { fields: ["id"] },
  tags: { fields: ["name"] },
  lessons: { fields: ["name", "orderIndex"], sort: ["orderIndex:asc"] },
};

const chunks = <T>(items: T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) =>
    items.slice(i * CHUNK, (i + 1) * CHUNK),
  );

async function page(urlParams: Record<string, unknown>) {
  const rows = await fetchAPI<RawDroplet[] | null>("/droplets", {
    urlParams: { fields: FIELDS, populate: POPULATE, ...urlParams },
    cache: "no-store",
  });
  return rows ?? [];
}

/** The requested droplets, or every published one; paged because REST caps lists at 25. */
async function loadRows(ids: number[]): Promise<RawDroplet[]> {
  const rows: RawDroplet[] = [];
  if (ids.length) {
    for (const group of chunks(ids))
      rows.push(
        ...(await page({
          filters: { id: { $in: group } },
          pagination: { pageSize: CHUNK },
        })),
      );
    return rows;
  }
  for (let p = 1; ; p++) {
    const got = await page({
      filters: { status: { $eq: "published" } },
      sort: ["id:asc"],
      pagination: { page: p, pageSize: CHUNK },
    });
    rows.push(...got);
    if (got.length < CHUNK) return rows;
  }
}

async function pickedIdsOf(ids: number[]): Promise<Set<number>> {
  const picked = new Set<number>();
  for (const group of chunks(ids)) {
    const res = await getPickedBadges(group, { fresh: true });
    if (!res.ok) throw new Error(`Reading picked badges failed: ${res.error}`);
    for (const b of res.data) picked.add(b.dropletId);
  }
  return picked;
}

async function optionsOf(id: number) {
  const res = await getBadgeOptions(id, { fresh: true });
  if (!res.ok) throw new Error(`Reading options failed: ${res.error}`);
  return res.data;
}

function writeAtomic(file: string, text: string) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const sameIds = (a: number[] = [], b: number[]) =>
  a.length === b.length && a.every((n, i) => n === b[i]);

async function generate(args: ReturnType<typeof parseBackfillArgv>) {
  const url = process.env.NEXT_PUBLIC_STRAPI_API_URL as string;
  const dir = path.join(__dirname, "runs", runDirName(url));
  const stateFile = path.join(dir, "state.json");
  const state: RunState = fs.existsSync(stateFile)
    ? JSON.parse(fs.readFileSync(stateFile, "utf8"))
    : emptyState(url);
  if (state.version !== 1)
    throw new Error(`${stateFile} has an unknown version; move it aside`);
  if (new URL(state.strapiUrl).origin !== new URL(url).origin)
    throw new Error(
      `${stateFile} belongs to ${state.strapiUrl}, not this host`,
    );

  const outcomes: { id: number; outcome: string; reason?: string }[] = [];
  const rows = await loadRows(args.droplets);
  const { targets, skipped } = selectTargets(rows, {
    requestedIds: args.droplets,
    pickedIds: await pickedIdsOf(rows.map((r) => r.id)),
    asUser: args.asUser,
  });
  for (const s of skipped)
    outcomes.push({ id: s.id, outcome: "skipped", reason: s.reason });

  const stored = new Map<number, number>();
  await runPool(targets, 4, async ({ droplet }) => {
    stored.set(droplet.id, (await optionsOf(droplet.id)).length);
  });
  const plan = planGeneration(
    targets.map((t) => t.droplet.id),
    stored,
    state,
    {
      regenerate: args.regenerate,
      explicitIds: new Set(args.droplets),
      limit: args.limit,
    },
  );
  console.log(
    `${rows.length} droplets read, ${targets.length} eligible: generate ${plan.generate.length}, reuse ${plan.reuse.length}, deferred ${plan.deferred.length}, skipped ${skipped.length}`,
  );
  if (args.dryRun) {
    console.log(summarize("Dry run", outcomes));
    return;
  }
  if (!(await confirmSpend(plan.generate.length, args.yes))) return;

  fs.mkdirSync(dir, { recursive: true });
  const userOf = new Map(targets.map((t) => [t.droplet.id, t.userId]));
  const rowOf = new Map(rows.map((r) => [r.id, r]));
  const save = (id: number, patch: Omit<DropletState, "updatedAt">) => {
    const prev = state.droplets[String(id)];
    state.droplets[String(id)] = {
      ...patch,
      name: rowOf.get(id)?.name ?? patch.name ?? prev?.name,
      userId: userOf.get(id) ?? prev?.userId,
      updatedAt: new Date().toISOString(),
    };
    writeAtomic(stateFile, JSON.stringify(state, null, 2));
  };

  for (const id of plan.reuse) {
    if (state.droplets[String(id)]?.status !== "options")
      save(id, { status: "options", source: "stored" });
    outcomes.push({ id, outcome: "reused" });
  }
  for (const id of plan.deferred) outcomes.push({ id, outcome: "deferred" });

  const { generateEmblemOptions } = await import("@/lib/badges/generate");
  const log = (id: number, outcome: string, reason?: string) => {
    outcomes.push({ id, outcome, reason });
    console.log(`droplet ${id}: ${outcome}${reason ? ` (${reason})` : ""}`);
  };
  const spent = { calls: 0, inputTokens: 0, outputTokens: 0 };
  await runPool(plan.generate, args.concurrency, async (id) => {
    const had = (stored.get(id) ?? 0) > 0;
    const fail = (reason: string) => {
      if (had)
        save(id, {
          status: "options",
          source: state.droplets[String(id)]?.source ?? "stored",
        });
      else save(id, { status: "failed", reason });
      log(id, "failed", reason);
    };
    const row = rowOf.get(id);
    const userId = userOf.get(id);
    if (!row || userId === undefined) return fail("missing_target");
    try {
      const { options, usage } = await generateEmblemOptions(
        toBadgeDroplet(row),
        { regenerate: had, deadline: Date.now() + DEADLINE_MS },
      );
      spent.calls += usage.calls;
      spent.inputTokens += usage.inputTokens;
      spent.outputTokens += usage.outputTokens;
      if (!options.length) return fail("generation_empty");
      const res = await storeBadgeOptions({
        dropletId: id,
        userId,
        options: options.map(toOptionInput),
      });
      if (res.ok) {
        save(id, { status: "options", source: "generated" });
        return log(id, "saved");
      }
      if (res.error !== "conflict") return fail(res.error);
      let pickedNow: boolean;
      try {
        pickedNow = (await pickedIdsOf([id])).has(id);
      } catch {
        return fail("conflict_check_failed");
      }
      if (pickedNow) {
        save(id, { status: "picked", reason: "picked_meanwhile" });
        return log(id, "skipped", "picked_meanwhile");
      }
      fail("emblem_conflict");
    } catch {
      fail("generation_error");
    }
  });

  // The review covers every droplet this run directory holds options for
  const reviewIds = Object.entries(state.droplets)
    .filter(([, s]) => s.status === "options")
    .map(([id]) => Number(id))
    .sort((a, b) => a - b);
  const missing = reviewIds.filter((id) => !rowOf.has(id));
  if (missing.length)
    for (const r of await loadRows(missing)) rowOf.set(r.id, r);
  const reasons = reviewIneligible(
    reviewIds.flatMap((id) => rowOf.get(id) ?? []),
    reviewIds,
    await pickedIdsOf(reviewIds),
  );
  const fresh = new Map<number, Awaited<ReturnType<typeof optionsOf>>>();
  await runPool(
    reviewIds.filter((id) => !reasons.has(id)),
    4,
    async (id) => {
      fresh.set(id, await optionsOf(id));
    },
  );
  const results: PreviewResult[] = [];
  const entries = [];
  for (const id of reviewIds) {
    const why = reasons.get(id);
    const options = fresh.get(id) ?? [];
    if (why || !options.length) {
      const picked = why === "picked";
      const reason = picked ? "picked_meanwhile" : why ?? "options_gone";
      save(id, { status: picked ? "picked" : "failed", reason });
      outcomes.push({ id, outcome: picked ? "picked" : "dropped", reason });
      continue;
    }
    const old = state.droplets[String(id)];
    const ids = options.map((o) => o.id);
    const changed =
      old.reviewOptionIds !== undefined && !sameIds(old.reviewOptionIds, ids);
    save(id, { ...old, reviewOptionIds: ids });
    const name = rowOf.get(id)?.name ?? old.name ?? `droplet ${id}`;
    const source = old.source ?? "stored";
    results.push({
      name,
      dropletId: id,
      note: source === "stored" ? "author's options" : undefined,
      options,
      usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
    });
    entries.push({ id, name, optionCount: options.length, changed, source });
  }
  const title = "Badge backfill review";
  const css = await badgeCss(renderPreview(results, "", title));
  const reviewFile = path.join(dir, "review.html");
  const picksFile = path.join(dir, "picks.txt");
  writeAtomic(reviewFile, renderPreview(results, css, title));
  writeAtomic(picksFile, renderPicks(entries, new Map()));

  console.log(summarize("Generate", outcomes));
  console.log(
    `Claude: ${spent.calls} calls, ${spent.inputTokens} input tokens, ${spent.outputTokens} output tokens`,
  );
  console.log(`Review: ${path.relative(process.cwd(), reviewFile)}`);
  console.log(`Picks: ${path.relative(process.cwd(), picksFile)}`);
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(HELP);
    return;
  }
  const args = parseBackfillArgv(argv);
  const needed = ["STRAPI_ACCESS_TOKEN", "NEXT_PUBLIC_STRAPI_API_URL"];
  if (args.command === "generate" && !args.dryRun)
    needed.push("ANTHROPIC_API_KEY");
  for (const key of needed)
    if (!process.env[key]) throw new Error(`${key} is not set`);
  if (args.command === "generate") await generate(args);
  else throw new Error("pick is not available yet");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
