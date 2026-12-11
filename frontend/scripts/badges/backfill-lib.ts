// Pure helpers for backfill.ts (ODY-1045). Nothing server-only is imported here.
import type { BadgeDroplet } from "@/lib/badges/prompt";
import {
  BADGE_MODEL,
  BADGE_PROMPT_VERSION,
  PALETTE_SINCE,
} from "@/lib/badges/prompt";
import type { BadgeOptionInput } from "@/types/droplet-badge";

export type RawDroplet = {
  id: number;
  name: string;
  description?: string | null;
  status?: string | null;
  isHidden?: boolean | null;
  inReview?: boolean | null;
  originalDropletId?: number | null;
  authorized_users?: { id: number }[] | null;
  tags?: { name: string }[] | null;
  lessons?: { name: string; orderIndex?: number | null }[] | null;
};

export const toBadgeDroplet = (raw: RawDroplet): BadgeDroplet => ({
  id: raw.id,
  name: raw.name,
  description: raw.description ?? null,
  tags: (raw.tags ?? []).map((t) => t.name),
  lessons: [...(raw.lessons ?? [])]
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
    .map((l) => l.name),
});

/** Mirrors the server action's `toInput`. */
export const toOptionInput = (o: {
  title: string;
  emblemSvg: string;
}): BadgeOptionInput => ({
  title: o.title,
  emblemSvg: o.emblemSvg,
  model: BADGE_MODEL,
  promptVersion: BADGE_PROMPT_VERSION,
});

export type BackfillArgs = {
  command: "generate" | "pick";
  droplets: number[];
  limit?: number;
  asUser?: number;
  regenerate: boolean;
  dryRun: boolean;
  yes: boolean;
  concurrency: number;
};

const FLAGS: Record<BackfillArgs["command"], string[]> = {
  generate: [
    "--droplet",
    "--limit",
    "--as-user",
    "--regenerate",
    "--dry-run",
    "--yes",
    "--concurrency",
  ],
  pick: ["--as-user", "--dry-run", "--yes"],
};

/** The command and flags from the command line; throws on a bad one. */
export function parseBackfillArgv(argv: string[]): BackfillArgs {
  const [command, ...rest] = argv;
  if (command !== "generate" && command !== "pick")
    throw new Error("Give a command: generate or pick");
  const args: BackfillArgs = {
    command,
    droplets: [],
    regenerate: false,
    dryRun: false,
    yes: false,
    concurrency: 2,
  };
  const number = (flag: string, value: string | undefined) => {
    const n = Number(value);
    if (!value || !Number.isInteger(n) || n < 1)
      throw new Error(`${flag} needs a positive whole number`);
    return n;
  };
  for (let i = 0; i < rest.length; i++) {
    const flag = rest[i];
    if (!FLAGS[command].includes(flag))
      throw new Error(`Unknown option ${flag} for ${command}`);
    if (flag === "--droplet") {
      const id = number(flag, rest[++i]);
      if (!args.droplets.includes(id)) args.droplets.push(id);
    } else if (flag === "--limit") args.limit = number(flag, rest[++i]);
    else if (flag === "--as-user") args.asUser = number(flag, rest[++i]);
    else if (flag === "--concurrency") {
      args.concurrency = number(flag, rest[++i]);
      if (args.concurrency > 4) throw new Error("--concurrency is 1 to 4");
    } else if (flag === "--regenerate") args.regenerate = true;
    else if (flag === "--dry-run") args.dryRun = true;
    else args.yes = true;
  }
  return args;
}

const VERSION = /^badge-(\d{4}-\d{2}-\d{2})\.(\d+)$/;

/** Old when drawn before the current palette; null or unparsable counts as old, absent (backend not reporting it) does not. */
export function isOldStyle(promptVersion: string | null | undefined): boolean {
  if (promptVersion === undefined) return false;
  const mine = VERSION.exec(promptVersion ?? "");
  if (!mine) return true;
  const since = VERSION.exec(PALETTE_SINCE) as RegExpExecArray;
  if (mine[1] !== since[1]) return mine[1] < since[1];
  return Number(mine[2]) < Number(since[2]);
}

/** True when any option lacks the `promptVersion` key, so the backend predates it. */
export const lacksPromptVersion = (options: object[]) =>
  options.some((o) => !("promptVersion" in o));

export type SkipReason =
  | "not_found"
  | "not_published"
  | "draft_copy"
  | "hidden"
  | "in_review"
  | "picked"
  | "no_author";

/** Applies the backfill rules; null `isHidden` / `inReview` count as false. */
export function selectTargets(
  rows: RawDroplet[],
  opts: { requestedIds: number[]; pickedIds: Set<number>; asUser?: number },
) {
  const targets: { droplet: RawDroplet; userId: number }[] = [];
  const skipped: { id: number; reason: SkipReason }[] = [];
  const found = new Set(rows.map((r) => r.id));
  for (const id of opts.requestedIds)
    if (!found.has(id)) skipped.push({ id, reason: "not_found" });
  for (const row of rows) {
    const userId = row.authorized_users?.[0]?.id ?? opts.asUser;
    const reason: SkipReason | null =
      row.status !== "published"
        ? "not_published"
        : row.originalDropletId != null
          ? "draft_copy"
          : row.isHidden === true
            ? "hidden"
            : row.inReview === true
              ? "in_review"
              : opts.pickedIds.has(row.id)
                ? "picked"
                : userId === undefined
                  ? "no_author"
                  : null;
    if (reason) skipped.push({ id: row.id, reason });
    else targets.push({ droplet: row, userId: userId as number });
  }
  return { targets, skipped };
}

/** Why each listed droplet is no longer reviewable (the author is not checked). */
export function reviewIneligible(
  rows: RawDroplet[],
  ids: number[],
  pickedIds: Set<number>,
): Map<number, SkipReason> {
  const { skipped } = selectTargets(rows, { requestedIds: ids, pickedIds });
  return new Map(
    skipped
      .filter((s) => s.reason !== "no_author")
      .map((s) => [s.id, s.reason]),
  );
}

export type DropletState = {
  name?: string;
  status: "options" | "failed" | "picked";
  reason?: string;
  userId?: number;
  source?: "generated" | "stored";
  reviewOptionIds?: number[];
  updatedAt: string;
};

export type RunState = {
  version: 1;
  strapiUrl: string;
  droplets: Record<string, DropletState>;
};

export const emptyState = (strapiUrl: string): RunState => ({
  version: 1,
  strapiUrl,
  droplets: {},
});

/** `backfill-<host>`, so a dev run is never resumed against prod. */
export const runDirName = (strapiUrl: string) =>
  `backfill-${new URL(strapiUrl).host.replace(/[^a-zA-Z0-9.-]/g, "-")}`;

/** Which droplets to send to Claude, reuse or defer (Design Decision 3). */
export function planGeneration(
  targetIds: number[],
  storedCount: Map<number, number>,
  state: RunState,
  opts: {
    regenerate: boolean;
    explicitIds: Set<number>;
    limit?: number;
    oldStyle?: Set<number>;
  },
) {
  const generate: number[] = [];
  const reuse: number[] = [];
  const deferred: number[] = [];
  for (const id of targetIds) {
    const stored = (storedCount.get(id) ?? 0) > 0;
    const saved = state.droplets[String(id)];
    const savedHere =
      saved?.status === "options" && saved.source === "generated";
    const reuseIt =
      stored && !opts.oldStyle?.has(id)
        ? !opts.regenerate || (savedHere && !opts.explicitIds.has(id))
        : false;
    if (reuseIt) reuse.push(id);
    else if (opts.limit !== undefined && generate.length >= opts.limit)
      deferred.push(id);
    else generate.push(id);
  }
  return { generate, reuse, deferred };
}

export type Choice = number | "skip";

type PickEntry = {
  id: number;
  name: string;
  optionCount: number;
  changed: boolean;
  source: "generated" | "stored";
  redrawn?: boolean;
  oldStyle?: boolean;
};

/** The picks file: one line per droplet, earlier choices kept unless the options changed. */
export function renderPicks(
  entries: PickEntry[],
  previous: Map<number, Choice>,
): string {
  const lines = [
    "# <dropletId> <1|2|3|skip>  - edit the choice, then run: backfill.ts pick",
  ];
  for (const e of entries) {
    const kept = e.changed ? undefined : previous.get(e.id);
    const choice =
      kept !== undefined && (kept === "skip" || kept <= e.optionCount)
        ? kept
        : 1;
    const notes = [
      e.changed && previous.has(e.id) ? "regenerated" : "",
      e.redrawn ? "redrawn: old style" : "",
      e.oldStyle ? "old style" : "",
      e.source === "stored" ? "author's options" : "",
    ].filter(Boolean);
    const name = e.name.replace(/\s+/g, " ").trim();
    lines.push(
      `${e.id} ${choice}  # ${name} (${e.optionCount} options)${notes.length ? ` - ${notes.join(", ")}` : ""}`,
    );
  }
  return `${lines.join("\n")}\n`;
}

const PICK_LINE = /^\s*(\d+)\s+(\d+|skip)\s*(#.*)?$/;

/** Reads the picks file. Errors give the line number and kind only, never the line. */
export function parsePicks(text: string) {
  const picks = new Map<number, Choice>();
  const lines = new Map<number, number>();
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.trim().startsWith("#")) return;
    const m = PICK_LINE.exec(line);
    if (!m) return void errors.push(`line ${i + 1}: bad syntax`);
    const id = Number(m[1]);
    if (picks.has(id)) return void errors.push(`line ${i + 1}: duplicate id`);
    picks.set(id, m[2] === "skip" ? "skip" : Number(m[2]));
    lines.set(id, i + 1);
  });
  return { picks, lines, errors };
}

export const sameIds = (a: number[] | undefined, b: number[]) =>
  a !== undefined && a.length === b.length && a.every((n, i) => n === b[i]);

/** True when the options differ from the ones the admin last reviewed. */
export const optionsChanged = (reviewed: number[] | undefined, now: number[]) =>
  reviewed !== undefined && !sameIds(reviewed, now);

/** Errors that need only the picks file and the run state (no Strapi read). */
export function checkPicks(
  picks: Map<number, Choice>,
  lines: Map<number, number>,
  state: RunState,
  asUser?: number,
): Map<number, string> {
  const errors = new Map<number, string>();
  for (const [id, choice] of picks) {
    const entry = state.droplets[String(id)];
    const ids = entry?.reviewOptionIds;
    const at = `line ${lines.get(id)}: droplet ${id}`;
    if (entry?.status === "picked") continue;
    if (entry?.status !== "options" || !ids)
      errors.set(id, `${at}: not waiting for a pick in this run directory`);
    else if (choice !== "skip" && (choice < 1 || choice > ids.length))
      errors.set(id, `${at}: option ${choice} is not 1 to ${ids.length}`);
    else if (choice !== "skip" && (entry.userId ?? asUser) === undefined)
      errors.set(id, `${at}: no user recorded; pass --as-user`);
  }
  return errors;
}

/** Checks every pick against the run state and fresh Strapi data; errors abort, skips do not. */
export function resolvePicks(
  picks: Map<number, Choice>,
  lines: Map<number, number>,
  state: RunState,
  fresh: Map<number, number[]>,
  pickedIds: Set<number>,
  ineligible: Map<number, SkipReason>,
  asUser?: number,
) {
  const toPick: { dropletId: number; optionId: number; userId: number }[] = [];
  const skipped: { id: number; reason: string }[] = [];
  const bad = checkPicks(picks, lines, state, asUser);
  for (const [id, choice] of picks) {
    const entry = state.droplets[String(id)];
    if (bad.has(id)) continue;
    if (entry.status === "picked") {
      skipped.push({ id, reason: "already_picked" });
      continue;
    }
    const ids = entry.reviewOptionIds as number[];
    const why = pickedIds.has(id) ? "already_picked" : ineligible.get(id);
    if (choice === "skip") skipped.push({ id, reason: "skipped_by_admin" });
    else if (why) skipped.push({ id, reason: why });
    else if (!sameIds(fresh.get(id), ids))
      skipped.push({ id, reason: "options_changed" });
    else
      toPick.push({
        dropletId: id,
        optionId: ids[choice - 1],
        userId: (entry.userId ?? asUser) as number,
      });
  }
  for (const [id, entry] of Object.entries(state.droplets))
    if (entry.status === "options" && !picks.has(Number(id)))
      skipped.push({ id: Number(id), reason: "not_listed" });
  return { toPick, skipped, errors: [...bad.values()] };
}

/** Counts per outcome, then `id reason` lines. Ids and reason codes only. */
export function summarize(
  title: string,
  outcomes: { id: number; outcome: string; reason?: string }[],
): string {
  const counts = new Map<string, number>();
  for (const o of outcomes)
    counts.set(o.outcome, (counts.get(o.outcome) ?? 0) + 1);
  return [
    `${title}: ${[...counts].map(([k, n]) => `${k} ${n}`).join(", ") || "nothing to do"}`,
    ...outcomes
      .filter((o) => o.reason)
      .map((o) => `  ${o.id} ${o.outcome}: ${o.reason}`),
  ].join("\n");
}

/** Runs `fn` over the items with at most `n` in flight. */
export async function runPool<T>(
  items: T[],
  n: number,
  fn: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
}
