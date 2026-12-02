import { z } from "zod";

// Ribbon title limits (ODY-992); the store route enforces the same 1-60.
export const BADGE_TITLE_MAX = 60;
export const badgeTitleSchema = z.string().trim().min(1).max(BADGE_TITLE_MAX);
