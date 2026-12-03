"use server";

import { assertOwner } from "@/lib/auth/guards";
import { requireRole } from "@/lib/auth/require-role";
import { isValidId } from "@/lib/auth/valid-id";
import {
  badgeClient,
  generateEmblemOptions,
  normalizeEmblem,
  redrawEmblem,
  type EmblemOption,
  type Usage,
} from "@/lib/badges/generate";
import type { BadgeOptionsResult } from "@/lib/badges/options";
import {
  BADGE_MODEL,
  BADGE_PROMPT_VERSION,
  type BadgeDroplet,
} from "@/lib/badges/prompt";
import { checkRateLimit } from "@/lib/import/rate-limiter";
import {
  getBadgeOptions,
  getPickedBadges,
  saveBadgeOptions,
} from "@/lib/requests/droplet-badge";
import { isFrozenFor } from "@/lib/review-roles";
import { fetchAPI } from "@/lib/utils";
import type { BadgeOption, BadgeOptionInput } from "@/types/droplet-badge";

const GENERATION_DEADLINE_MS = 50_000; // under the ALB's 60 s idle timeout
const REDRAW_MIN_LEFT_MS = 12_000;
// Options and picks are read past the cache, so a pick on another task is seen at once
const FRESH = { fresh: true } as const;

type Fail = Extract<BadgeOptionsResult, { ok: false }>["error"];
const fail = (error: Fail): BadgeOptionsResult => ({ ok: false, error });

type RawDroplet = {
  name: string;
  description?: string | null;
  inReview?: boolean | null;
  authorized_users?: { id: number }[] | null;
  tags?: { name: string }[] | null;
  lessons?: { name: string }[] | null;
};

type Loaded = {
  droplet: BadgeDroplet;
  ownerIds: number[];
  inReview: boolean;
};

/** One fresh read of the droplet whose id was passed (the live one in an edit flow). */
async function loadBadgeDroplet(id: number): Promise<Loaded | null | "error"> {
  try {
    const rows = await fetchAPI<RawDroplet[] | null>("/droplets", {
      urlParams: {
        filters: { id: { $eq: id } },
        fields: ["name", "description", "inReview"],
        populate: {
          authorized_users: { fields: ["id"] },
          tags: { fields: ["name"] },
          lessons: { fields: ["name", "orderIndex"], sort: ["orderIndex:asc"] },
        },
        pagination: { pageSize: 1 },
      },
      cache: "no-store",
    });
    const raw = rows?.[0];
    if (!raw) return null;
    return {
      droplet: {
        id,
        name: raw.name,
        description: raw.description ?? null,
        tags: (raw.tags ?? []).map((t) => t.name),
        lessons: (raw.lessons ?? []).map((l) => l.name),
      },
      ownerIds: (raw.authorized_users ?? []).map((u) => u.id),
      inReview: !!raw.inReview,
    };
  } catch {
    return "error";
  }
}

const toInput = (o: EmblemOption): BadgeOptionInput => ({
  title: o.title,
  emblemSvg: o.emblemSvg,
  model: BADGE_MODEL,
  promptVersion: BADGE_PROMPT_VERSION,
});

const rowsOf = (data: BadgeOption[]) =>
  data.map(({ id, title, emblemSvg }) => ({ id, title, emblemSvg }));

type Flow = { result: BadgeOptionsResult; saved: number; outcome: string };

/** A save hit 409: find the colliding options, redraw each once, save the rest. */
async function recoverFromConflict(
  droplet: BadgeDroplet,
  userId: number,
  options: EmblemOption[],
  deadline: number,
  usage: Usage,
): Promise<Flow> {
  const base = { dropletId: droplet.id, userId };
  const slots: (EmblemOption | null)[] = [];
  for (const option of options) {
    const solo = await saveBadgeOptions({
      ...base,
      options: [toInput(option)],
    });
    if (solo.ok) slots.push(option);
    else if (solo.error === "conflict") slots.push(null);
    else
      return { result: fail("unavailable"), saved: 0, outcome: "save_failed" };
  }

  if (slots.every((s) => s === null)) {
    const picked = await getPickedBadges([droplet.id], FRESH);
    if (picked.ok && picked.data.length > 0) {
      return { result: fail("already_picked"), saved: 0, outcome: "picked" };
    }
  }

  if (deadline - Date.now() >= REDRAW_MIN_LEFT_MS) {
    const ideas = options.map((o) => o.idea);
    await Promise.all(
      slots.map(async (slot, i) => {
        if (slot) return;
        const others = ideas.filter((_, j) => j !== i);
        const again = await redrawEmblem(
          droplet,
          ideas[i],
          others,
          { deadline },
          { client: badgeClient() },
        );
        usage.calls += again.usage.calls;
        usage.inputTokens += again.usage.inputTokens;
        usage.outputTokens += again.usage.outputTokens;
        const svg = again.emblemSvg;
        const taken = new Set(
          slots.flatMap((s) => (s ? [normalizeEmblem(s.emblemSvg)] : [])),
        );
        if (svg && !taken.has(normalizeEmblem(svg))) {
          slots[i] = { ...options[i], emblemSvg: svg };
        }
      }),
    );
  }

  const keep = slots.filter((s): s is EmblemOption => s !== null);
  const survivors = options.filter((_, i) => slots[i] === options[i]);
  for (const [set, outcome] of [
    [keep, "saved_after_conflict"],
    [survivors, "saved_survivors"],
  ] as const) {
    if (set.length === 0) break;
    const saved = await saveBadgeOptions({
      ...base,
      options: set.map(toInput),
    });
    if (saved.ok) {
      return {
        result: { ok: true, options: rowsOf(saved.data) },
        saved: saved.data.length,
        outcome,
      };
    }
    if (saved.error !== "conflict") break;
  }
  return {
    result: fail("unavailable"),
    saved: 0,
    outcome: "conflict_unresolved",
  };
}

/**
 * Up to 3 Claude emblem options for a droplet the caller authors (or a System
 * Admin). Returns stored options first; `regenerate` makes a new set.
 */
export async function generateBadgeOptions(
  dropletId: number,
  opts?: { regenerate?: boolean },
): Promise<BadgeOptionsResult> {
  const gate = await requireRole([]);
  if (!gate.ok) {
    return fail(
      gate.error === "unauthenticated" ? "unauthorized" : "forbidden",
    );
  }
  const { user } = gate;
  if (!isValidId(dropletId)) return fail("forbidden");

  const loaded = await loadBadgeDroplet(dropletId);
  if (loaded === "error") return fail("unavailable");
  if (!loaded) return fail("forbidden");
  const owner = assertOwner(loaded.ownerIds, user);
  if (!owner.ok) return fail("forbidden");

  const regenerate = opts?.regenerate === true;
  const stored = await getBadgeOptions(dropletId, FRESH);
  if (!regenerate) {
    if (!stored.ok) return fail("unavailable");
    if (stored.data.length > 0) {
      return { ok: true, options: rowsOf(stored.data) };
    }
  }
  const picked = await getPickedBadges([dropletId], FRESH);
  if (!picked.ok) return fail("unavailable");
  if (picked.data.length > 0) return fail("already_picked");

  const isAuthor = loaded.ownerIds.includes(user.id);
  if (isFrozenFor(user.roles, loaded.inReview, isAuthor)) {
    return fail("in_review");
  }

  if (
    process.env.ENABLE_BADGE_AI !== "true" ||
    !process.env.ANTHROPIC_API_KEY
  ) {
    return fail("unavailable");
  }
  if (!checkRateLimit(user.email, user.roles, "badge").allowed) {
    return fail("rate_limited");
  }

  const started = Date.now();
  const deadline = started + GENERATION_DEADLINE_MS;
  const usage: Usage = { calls: 0, inputTokens: 0, outputTokens: 0 };
  let saved = 0;
  let outcome = "error";
  try {
    const gen = await generateEmblemOptions(
      loaded.droplet,
      { regenerate, deadline },
      { client: badgeClient() },
    );
    Object.assign(usage, gen.usage);
    if (gen.options.length === 0) {
      outcome = "generation_empty";
      return fail("unavailable");
    }
    const res = await saveBadgeOptions({
      dropletId,
      userId: user.id,
      options: gen.options.map(toInput),
    });
    let flow: Flow;
    if (res.ok) {
      flow = {
        result: { ok: true, options: rowsOf(res.data) },
        saved: res.data.length,
        outcome: "saved",
      };
    } else if (res.error === "conflict") {
      flow = await recoverFromConflict(
        loaded.droplet,
        user.id,
        gen.options,
        deadline,
        usage,
      );
    } else {
      flow = { result: fail("unavailable"), saved: 0, outcome: "save_failed" };
    }
    saved = flow.saved;
    outcome = flow.outcome;
    return flow.result;
  } catch {
    return fail("unavailable");
  } finally {
    console.info(
      JSON.stringify({
        event: "badge_options",
        dropletId,
        userId: user.id,
        model: BADGE_MODEL,
        promptVersion: BADGE_PROMPT_VERSION,
        calls: usage.calls,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        saved,
        ms: Date.now() - started,
        outcome,
      }),
    );
  }
}
