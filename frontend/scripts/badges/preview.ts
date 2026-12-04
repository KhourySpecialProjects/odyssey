/*
Shows the emblem options Claude designs for droplets (ODY-989), without saving
anything. To run, from frontend/:
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/preview.ts --droplet 123
  npx tsx --conditions=react-server --env-file=.env.local scripts/badges/preview.ts --sample 10 --yes
Needs ANTHROPIC_API_KEY, NEXT_PUBLIC_STRAPI_API_URL and STRAPI_ACCESS_TOKEN.
*/
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { estimateCost } from "@/lib/ai-review/models";
import { BADGE_MODEL, type BadgeDroplet } from "@/lib/badges/prompt";
import { fetchAPI } from "@/lib/utils";
import {
  badgeCss,
  parseArgv,
  renderPreview,
  type PreviewResult,
} from "./render";

const HELP = `Usage: preview.ts (--droplet <id> [--droplet <id> ...] | --sample <n>) [--yes]
Writes scripts/badges/runs/<date>-badges/preview.html. Saves nothing to Strapi.`;

type Raw = {
  id: number;
  name: string;
  description?: string | null;
  tags?: { name: string }[] | null;
  lessons?: { name: string; orderIndex?: number | null }[] | null;
};

const POPULATE = {
  tags: { fields: ["name"] },
  lessons: { fields: ["name", "orderIndex"] },
};

const toDroplet = (raw: Raw): BadgeDroplet => ({
  id: raw.id,
  name: raw.name,
  description: raw.description ?? null,
  tags: (raw.tags ?? []).map((t) => t.name),
  lessons: [...(raw.lessons ?? [])]
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
    .map((l) => l.name),
});

async function load(urlParams: Record<string, unknown>): Promise<Raw[]> {
  const rows = await fetchAPI<Raw[] | null>("/droplets", {
    urlParams: {
      fields: ["name", "description"],
      populate: POPULATE,
      ...urlParams,
    },
    cache: "no-store",
  });
  return rows ?? [];
}

async function loadDroplets(
  ids: number[],
  sample: number,
): Promise<BadgeDroplet[]> {
  const rows: Raw[] = [];
  for (const id of ids) {
    const found = await load({
      filters: { id: { $eq: id } },
      pagination: { pageSize: 1 },
    });
    if (found[0]) rows.push(found[0]);
    else console.error(`No droplet found for ${id}`);
  }
  if (sample)
    rows.push(
      ...(await load({
        filters: { status: { $eq: "published" } },
        sort: ["createdAt:desc"],
        pagination: { pageSize: sample },
      })),
    );
  // A droplet picked twice (by --droplet and --sample) is generated once
  const byId = new Map<number, Raw>();
  for (const row of rows) if (!byId.has(row.id)) byId.set(row.id, row);
  return [...byId.values()].map(toDroplet);
}

async function confirmSpend(count: number, yes: boolean): Promise<boolean> {
  // 4 calls per droplet (ideas + 3 draws); up to 8 with an ideas retry and 3 redraws
  const cost = (calls: number) =>
    estimateCost(Array(count * calls).fill(6000), "claude-sonnet-5-5", {
      batch: false,
      outputTokensEach: 800,
    }).toFixed(2);
  console.log(
    `${count} droplets, about ${count * 4} calls to ${BADGE_MODEL} (up to ${count * 8} with retries). Rough cost: $${cost(4)}, at most $${cost(8)}.`,
  );
  if (yes || !count) return true;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await rl.question("Send them? Type yes to continue: ");
  rl.close();
  return answer.trim().toLowerCase() === "yes";
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(HELP);
    return;
  }
  const args = parseArgv(argv);
  for (const key of [
    "ANTHROPIC_API_KEY",
    "STRAPI_ACCESS_TOKEN",
    "NEXT_PUBLIC_STRAPI_API_URL",
  ]) {
    if (!process.env[key]) throw new Error(`${key} is not set`);
  }

  const droplets = await loadDroplets(args.droplets, args.sample);
  if (!(await confirmSpend(droplets.length, args.yes))) return;

  const { generateEmblemOptions } = await import("@/lib/badges/generate");
  const results: PreviewResult[] = [];
  for (const d of droplets) {
    const { options, usage } = await generateEmblemOptions(d, {
      deadline: Date.now() + 50_000,
    });
    console.log(`droplet ${d.id}: ${options.length} options`);
    results.push({ name: d.name, options, usage });
  }

  const dir = path.join(
    __dirname,
    "runs",
    `${new Date().toISOString().slice(0, 10)}-badges`,
  );
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "preview.html");
  const css = await badgeCss(renderPreview(results));
  fs.writeFileSync(file, renderPreview(results, css));
  console.log(`Wrote ${path.relative(process.cwd(), file)}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
