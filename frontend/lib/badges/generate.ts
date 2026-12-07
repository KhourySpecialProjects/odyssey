import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { sanitizeEmblem } from "./emblem";
import {
  BADGE_EFFORT,
  BADGE_MODEL,
  DRAW_MAX_TOKENS,
  IDEAS_MAX_TOKENS,
  drawRequest,
  ideasRequest,
  parseIdeas,
  type BadgeDroplet,
  type BadgeIdeas,
  type BadgeRequest,
} from "./prompt";
import { badgeTitle, isShortTitleFor, needsShortTitle } from "./ribbon";

// Time budget (ms): see Design Decision 3 of ODY-989
const IDEAS_TIMEOUT_MS = 15_000;
const IDEAS_RETRY_MIN_LEFT_MS = 25_000;
const DRAW_TIMEOUT_MS = 30_000;
const REDRAW_MIN_LEFT_MS = 12_000;

export type Usage = {
  calls: number;
  inputTokens: number;
  outputTokens: number;
};
export type EmblemOption = { title: string; emblemSvg: string; idea: string };
export type Deps = { client?: Anthropic; now?: () => number };

let client: Anthropic | undefined;

/** One Claude client for all badge calls; it reads ANTHROPIC_API_KEY. */
export const badgeClient = () =>
  (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

/** Same cleanup as the backend's `normalizeSvg`, so duplicates match Strapi's. */
export function normalizeEmblem(svg: string): string {
  return svg
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .trim();
}

/** The sanitized SVG when it also has the 100x100 viewBox and no text elements; else null. */
export function validateEmblem(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const clean = sanitizeEmblem(raw);
  if (!clean) return null;
  const root = /^<svg\b[^>]*>/i.exec(clean)?.[0] ?? "";
  if (!/\sviewBox\s*=\s*["']\s*0\s+0\s+100\s+100\s*["']/i.test(root))
    return null;
  if (/<(text|tspan|textPath)\b/i.test(clean)) return null;
  return clean;
}

const emptyUsage = (): Usage => ({ calls: 0, inputTokens: 0, outputTokens: 0 });

function addUsage(total: Usage, more: Usage) {
  total.calls += more.calls;
  total.inputTokens += more.inputTokens;
  total.outputTokens += more.outputTokens;
}

type CallResult = { json: unknown | null; usage: Usage };

/** One structured call. Never throws: any failure gives `json: null`. */
export async function callJson(
  anthropic: Pick<Anthropic, "messages">,
  params: Anthropic.MessageCreateParamsNonStreaming,
  signal: AbortSignal,
): Promise<CallResult> {
  // A rejected call still counts as an attempt
  const usage: Usage = { ...emptyUsage(), calls: 1 };
  try {
    const message = await anthropic.messages.create(params, {
      signal,
      maxRetries: 1,
    });
    usage.inputTokens =
      (message.usage?.input_tokens ?? 0) +
      (message.usage?.cache_creation_input_tokens ?? 0) +
      (message.usage?.cache_read_input_tokens ?? 0);
    usage.outputTokens = message.usage?.output_tokens ?? 0;
    if (message.stop_reason !== "end_turn") return { json: null, usage };
    const text = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return { json: JSON.parse(text), usage };
  } catch {
    return { json: null, usage };
  }
}

function paramsFor(
  req: BadgeRequest,
  maxTokens: number,
): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model: BADGE_MODEL,
    max_tokens: maxTokens,
    output_config: {
      effort: BADGE_EFFORT,
      format: { type: "json_schema", schema: req.schema },
    },
    system: req.system,
    messages: [{ role: "user", content: req.user }],
  };
}

/** A signal that aborts after `ms`, or at the deadline if that comes first. */
function signalFor(ms: number, deadline: number, now: () => number) {
  return AbortSignal.timeout(Math.max(1, Math.min(ms, deadline - now())));
}

async function draw(
  anthropic: Pick<Anthropic, "messages">,
  d: BadgeDroplet,
  idea: string,
  otherIdeas: string[],
  deadline: number,
  now: () => number,
): Promise<{ svg: string | null; usage: Usage }> {
  const { json, usage } = await callJson(
    anthropic,
    paramsFor(drawRequest(d, idea, otherIdeas), DRAW_MAX_TOKENS),
    signalFor(DRAW_TIMEOUT_MS, deadline, now),
  );
  const raw = (json as { svg?: unknown } | null)?.svg;
  return { svg: validateEmblem(raw), usage };
}

async function getIdeas(
  anthropic: Pick<Anthropic, "messages">,
  d: BadgeDroplet,
  regenerate: boolean,
  deadline: number,
  now: () => number,
  usage: Usage,
): Promise<BadgeIdeas | null> {
  const params = paramsFor(ideasRequest(d, regenerate), IDEAS_MAX_TOKENS);
  const wantsTitle = needsShortTitle(d.name);
  let usable: BadgeIdeas | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt === 1 && deadline - now() < IDEAS_RETRY_MIN_LEFT_MS) break;
    const res = await callJson(
      anthropic,
      params,
      signalFor(IDEAS_TIMEOUT_MS, deadline, now),
    );
    addUsage(usage, res.usage);
    const parsed = parseIdeas(res.json);
    // A missing or unfit short title is worth one retry; the ideas are kept
    const titled = !!parsed?.title && isShortTitleFor(parsed.title, d.name);
    if (parsed && (!wantsTitle || titled)) return parsed;
    usable ??= parsed;
  }
  return usable;
}

/**
 * Designs up to 3 emblem options for a droplet: one ideas call, then 3 parallel
 * draws, each redrawn once on failure. Never throws; `options` may be empty.
 */
export async function generateEmblemOptions(
  d: BadgeDroplet,
  opts: { regenerate?: boolean; deadline: number },
  deps: Deps = {},
): Promise<{ options: EmblemOption[]; usage: Usage }> {
  const anthropic = deps.client ?? badgeClient();
  const now = deps.now ?? Date.now;
  const usage = emptyUsage();

  const got = await getIdeas(
    anthropic,
    d,
    opts.regenerate === true,
    opts.deadline,
    now,
    usage,
  );
  if (!got) return { options: [], usage };
  const { ideas } = got;

  const others = (i: number) =>
    ideas.filter((_, j) => j !== i).map((o) => o.idea);
  const drawSlot = (i: number) =>
    draw(anthropic, d, ideas[i].idea, others(i), opts.deadline, now);

  // Started together, not one after another
  const first = await Promise.all(ideas.map((_, i) => drawSlot(i)));
  first.forEach((r) => addUsage(usage, r.usage));

  const svgs: (string | null)[] = first.map((r) => r.svg);
  const seen = new Set<string>();
  const isDuplicate = (svg: string) => seen.has(normalizeEmblem(svg));
  svgs.forEach((svg, i) => {
    if (!svg) return;
    if (isDuplicate(svg)) svgs[i] = null;
    else seen.add(normalizeEmblem(svg));
  });

  const failed = svgs.flatMap((svg, i) => (svg ? [] : [i]));
  if (failed.length && opts.deadline - now() >= REDRAW_MIN_LEFT_MS) {
    const again = await Promise.all(failed.map((i) => drawSlot(i)));
    again.forEach((r, k) => {
      addUsage(usage, r.usage);
      // Kept slots are all in `seen`, so a repeat of any of them is dropped
      if (r.svg && !isDuplicate(r.svg)) {
        svgs[failed[k]] = r.svg;
        seen.add(normalizeEmblem(r.svg));
      }
    });
  }

  const title = badgeTitle(d.name, got.title);
  const options = svgs.flatMap((svg, i) =>
    svg ? [{ title, emblemSvg: svg, idea: ideas[i].idea }] : [],
  );
  return { options, usage };
}

/** Draws one idea again, for example after a collision; one try, no retry. */
export async function redrawEmblem(
  d: BadgeDroplet,
  idea: string,
  otherIdeas: string[],
  opts: { deadline: number },
  deps: Deps = {},
): Promise<{ emblemSvg: string | null; usage: Usage }> {
  const now = deps.now ?? Date.now;
  const { svg, usage } = await draw(
    deps.client ?? badgeClient(),
    d,
    idea,
    otherIdeas,
    opts.deadline,
    now,
  );
  return { emblemSvg: svg, usage };
}
