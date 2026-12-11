/*
Makes badge options for published droplets that have no badge yet (ODY-1045).
To run, from frontend/:
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/backfill.ts generate --dry-run
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/backfill.ts generate --droplet 123 --yes
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/backfill.ts pick --dry-run
Needs NEXT_PUBLIC_STRAPI_API_URL and STRAPI_ACCESS_TOKEN, plus ANTHROPIC_API_KEY to generate.
*/
import fs from "node:fs";
import path from "node:path";
import {
  getBadgeOptions,
  getPickedBadges,
  storeBadgeOptions,
  storeBadgePick,
} from "@/lib/requests/droplet-badge";
import { fetchAPI } from "@/lib/utils";
import {
  emptyState,
  isOldStyle,
  lacksPromptVersion,
  parseBackfillArgv,
  parsePicks,
  planGeneration,
  resolvePicks,
  reviewIneligible,
  renderPicks,
  runDirName,
  runPool,
  selectTargets,
  summarize,
  toBadgeDroplet,
  toOptionInput,
  type Choice,
  checkPicks,
  optionsChanged,
  type DropletState,
  type RawDroplet,
  type RunState,
} from "./backfill-lib";
import { confirmSpend, confirmYes } from "./cli";
import { badgeCss, renderPreview, type PreviewResult } from "./render";

const HELP = `Usage: backfill.ts generate [--droplet <id> ...] [--limit <n>] [--as-user <id>]
                            [--regenerate] [--dry-run] [--yes] [--concurrency <1-4>]
Saves badge options for published droplets with no badge (--as-user is the
creator for droplets with no author), then writes review.html
and picks.txt to scripts/badges/runs/backfill-<host>/. Picks nothing.

       backfill.ts pick [--as-user <id>] [--dry-run] [--yes]
(--as-user is used only for droplets with no recorded user.) Reads picks.txt from the same directory and picks the chosen badge for each droplet.`;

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

/** The choices in picks.txt, or none if it is missing; a bad file stops the run. */
function readPicks(picksFile: string) {
  const none = {
    picks: new Map<number, Choice>(),
    lines: new Map<number, number>(),
  };
  if (!fs.existsSync(picksFile)) return none;
  const { picks, lines, errors } = parsePicks(
    fs.readFileSync(picksFile, "utf8"),
  );
  if (errors.length) throw new Error(`picks.txt:\n${errors.join("\n")}`);
  return { picks, lines };
}

/** The run directory for this Strapi host and its state, refused if it belongs to another host. */
function openRun() {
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
  return { dir, stateFile, state };
}

async function generate(args: ReturnType<typeof parseBackfillArgv>) {
  const { dir, stateFile, state } = openRun();
  const picksFile = path.join(dir, "picks.txt");
  const earlier = readPicks(picksFile).picks;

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
  const oldStyle = new Set<number>();
  let noVersion = false;
  await runPool(targets, 4, async ({ droplet }) => {
    const options = await optionsOf(droplet.id);
    stored.set(droplet.id, options.length);
    if (lacksPromptVersion(options)) noVersion = true;
    if (options.some((o) => isOldStyle(o.promptVersion)))
      oldStyle.add(droplet.id);
  });
  const plan = planGeneration(
    targets.map((t) => t.droplet.id),
    stored,
    state,
    {
      regenerate: args.regenerate,
      explicitIds: new Set(args.droplets),
      limit: args.limit,
      oldStyle,
    },
  );
  if (noVersion)
    console.warn(
      "Strapi doesn't report promptVersion; old-style redraw is off for this run (needs the ODY-1045 backend change).",
    );
  console.log(
    `${rows.length} droplets read, ${targets.length} eligible: generate ${plan.generate.length}, reuse ${plan.reuse.length}, deferred ${plan.deferred.length}, old style redraws ${plan.generate.filter((id) => oldStyle.has(id)).length}, skipped ${skipped.length}`,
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
      reviewOptionIds: patch.reviewOptionIds ?? prev?.reviewOptionIds,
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
  for (const id of plan.deferred)
    outcomes.push({
      id,
      outcome: "deferred",
      reason: oldStyle.has(id) ? "old_style" : undefined,
    });

  const { generateEmblemOptions } = await import("@/lib/badges/generate");
  const log = (id: number, outcome: string, reason?: string) => {
    outcomes.push({ id, outcome, reason });
    console.log(`droplet ${id}: ${outcome}${reason ? ` (${reason})` : ""}`);
  };
  const redrawn = new Set<number>();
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
        if (oldStyle.has(id)) redrawn.add(id);
        return log(id, "saved", oldStyle.has(id) ? "old_style" : undefined);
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
  const reviewed: [number, number[]][] = [];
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
    const changed = optionsChanged(old.reviewOptionIds, ids);
    reviewed.push([id, ids]);
    const name = rowOf.get(id)?.name ?? old.name ?? `droplet ${id}`;
    const source = old.source ?? "stored";
    const stillOld = options.some((o) => isOldStyle(o.promptVersion));
    results.push({
      name,
      dropletId: id,
      note:
        [
          source === "stored" ? "author's options" : "",
          stillOld ? "old style" : "",
        ]
          .filter(Boolean)
          .join(", ") || undefined,
      options,
      usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
    });
    entries.push({
      id,
      name,
      optionCount: options.length,
      changed,
      source,
      redrawn: redrawn.has(id),
      oldStyle: stillOld,
    });
  }
  const title = "Badge backfill review";
  const css = await badgeCss(renderPreview(results, "", title));
  const reviewFile = path.join(dir, "review.html");
  writeAtomic(reviewFile, renderPreview(results, css, title));
  writeAtomic(picksFile, renderPicks(entries, earlier));
  // State learns the new ids only once the files show them
  for (const [id, ids] of reviewed)
    save(id, { ...state.droplets[String(id)], reviewOptionIds: ids });

  console.log(summarize("Generate", outcomes));
  console.log(
    `Claude: ${spent.calls} calls, ${spent.inputTokens} input tokens, ${spent.outputTokens} output tokens`,
  );
  console.log(`Review: ${path.relative(process.cwd(), reviewFile)}`);
  console.log(`Picks: ${path.relative(process.cwd(), picksFile)}`);
}

async function pick(args: ReturnType<typeof parseBackfillArgv>) {
  const { dir, stateFile, state } = openRun();
  const picksFile = path.join(dir, "picks.txt");
  if (!fs.existsSync(picksFile))
    throw new Error(`${picksFile} not found; run generate first`);
  const parsed = parsePicks(fs.readFileSync(picksFile, "utf8"));
  if (parsed.errors.length) throw new Error(parsed.errors.join("\n"));
  const early = checkPicks(parsed.picks, parsed.lines, state, args.asUser);
  if (early.size) throw new Error([...early.values()].join("\n"));

  // Re-check every listed droplet against Strapi right before picking
  const listed = [...parsed.picks.keys()];
  const rows = listed.length ? await loadRows(listed) : [];
  const pickedIds = await pickedIdsOf(listed);
  const ineligible = reviewIneligible(rows, listed, pickedIds);
  const fresh = new Map<number, number[]>();
  await runPool(
    listed.filter(
      (id) =>
        state.droplets[String(id)]?.status === "options" &&
        !pickedIds.has(id) &&
        !ineligible.has(id),
    ),
    4,
    async (id) => {
      fresh.set(
        id,
        (await optionsOf(id)).map((o) => o.id),
      );
    },
  );
  const { toPick, skipped, errors } = resolvePicks(
    parsed.picks,
    parsed.lines,
    state,
    fresh,
    pickedIds,
    ineligible,
    args.asUser,
  );
  if (errors.length) throw new Error(errors.join("\n"));

  const outcomes: { id: number; outcome: string; reason?: string }[] =
    skipped.map((s) => ({ id: s.id, outcome: "skipped", reason: s.reason }));
  console.log(`${toPick.length} to pick, ${skipped.length} skipped`);
  if (args.dryRun) {
    for (const p of toPick) {
      const ids = state.droplets[String(p.dropletId)].reviewOptionIds ?? [];
      console.log(
        `droplet ${p.dropletId}: option ${ids.indexOf(p.optionId) + 1}`,
      );
    }
    console.log(summarize("Dry run", outcomes));
    return;
  }
  if (
    toPick.length &&
    !(await confirmYes(
      `Picking makes these the droplets' badges. Undo is only by deleting the row in the Strapi admin. Type yes to pick ${toPick.length} badges: `,
      args.yes,
    ))
  )
    return;

  const mark = (id: number, patch: Omit<DropletState, "updatedAt">) => {
    state.droplets[String(id)] = {
      ...state.droplets[String(id)],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    writeAtomic(stateFile, JSON.stringify(state, null, 2));
  };
  const log = (id: number, outcome: string, reason?: string) => {
    outcomes.push({ id, outcome, reason });
    console.log(`droplet ${id}: ${outcome}${reason ? ` (${reason})` : ""}`);
  };
  for (const s of skipped)
    if (
      s.reason === "already_picked" &&
      state.droplets[String(s.id)]?.status !== "picked"
    )
      mark(s.id, { status: "picked", reason: "already_picked" });
  for (const p of toPick) {
    const res = await storeBadgePick(p);
    if (res.ok) {
      mark(p.dropletId, { status: "picked" });
      log(p.dropletId, "picked");
    } else if (res.error === "conflict") {
      mark(p.dropletId, { status: "picked", reason: "already_picked" });
      log(p.dropletId, "skipped", "already_picked");
    } else if (res.error === "not_found") {
      // The backend checks the option before the pick, so a pick made meanwhile also lands here
      if ((await pickedIdsOf([p.dropletId])).has(p.dropletId)) {
        mark(p.dropletId, { status: "picked", reason: "already_picked" });
        log(p.dropletId, "skipped", "already_picked");
      } else log(p.dropletId, "failed", "option_gone");
    } else log(p.dropletId, "failed", res.error);
  }
  console.log(summarize("Pick", outcomes));
  console.log(
    "Students see the badges within about 15 minutes (the picked-badge cache).",
  );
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
  else await pick(args);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
