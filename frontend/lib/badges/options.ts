import { REVIEW_FROZEN_MESSAGE } from "@/lib/review-roles";

// The contract with ODY-992's picker. Client-safe: no server imports.
export type BadgeOptionsError =
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "unavailable"
  | "already_picked"
  | "in_review";

export type BadgeOptionsResult =
  | { ok: true; options: { id: number; title: string; emblemSvg: string }[] }
  | { ok: false; error: BadgeOptionsError };

export const BADGE_ERROR_COPY: Record<BadgeOptionsError, string> = {
  unauthorized: "Sign in to make a badge.",
  forbidden: "Only this droplet's authors can make its badge.",
  rate_limited:
    "You've made a lot of badges this hour. You can still submit, and add a badge later.",
  unavailable:
    "We couldn't make badges right now. You can still submit, and add a badge later.",
  already_picked: "This droplet already has a badge.",
  in_review: REVIEW_FROZEN_MESSAGE,
};
