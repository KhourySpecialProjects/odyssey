"use server";

import { assertOwner, withAuth } from "@/lib/auth/guards";
import { loadDropletForWrite } from "@/lib/auth/review-freeze";
import { REVIEW_FROZEN_ERROR, isFrozenFor } from "@/lib/review-roles";
import { pickBadge } from "@/lib/requests/droplet-badge";
import { badgeTitleSchema } from "@/lib/validations/droplet-badge";
import type { PickedBadge } from "@/types/droplet-badge";

export type PickDropletBadgeError =
  | "unauthenticated"
  | "forbidden"
  | "in_review"
  | "invalid_input"
  | "not_found"
  | "already_picked"
  | "failed";

export type PickDropletBadgeResult =
  | { ok: true; error: null; data: PickedBadge }
  | { ok: false; error: PickDropletBadgeError; data: null };

const isRowId = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= 2147483647;

const deny = (error: PickDropletBadgeError): PickDropletBadgeResult => ({
  ok: false,
  error,
  data: null,
});

const PICK_ERRORS = {
  conflict: "already_picked",
  invalid: "invalid_input",
  not_found: "not_found",
  failed: "failed",
} as const;

/** Saves the creator's pick (and edited title) on the live droplet for an edit draft. */
export async function pickDropletBadge(
  dropletId: number,
  optionId: number,
  title?: string,
): Promise<PickDropletBadgeResult> {
  return withAuth([], async (user): Promise<PickDropletBadgeResult> => {
    const parsedTitle =
      title === undefined ? undefined : badgeTitleSchema.safeParse(title);
    if (
      !isRowId(dropletId) ||
      !isRowId(optionId) ||
      (parsedTitle && !parsedTitle.success)
    ) {
      return deny("invalid_input");
    }
    try {
      const draft = await loadDropletForWrite(dropletId);
      if (!draft) return deny("not_found");
      if (!assertOwner(draft.ownerIds, user).ok) return deny("forbidden");
      const isAuthor = draft.ownerIds.includes(user.id);
      if (isFrozenFor(user.roles, draft.inReview, isAuthor)) {
        return deny(REVIEW_FROZEN_ERROR);
      }

      let targetId = draft.id;
      if (draft.originalDropletId != null) {
        const live = await loadDropletForWrite(draft.originalDropletId);
        if (!live) return deny("not_found");
        if (!assertOwner(live.ownerIds, user).ok) return deny("forbidden");
        targetId = live.id;
      }

      const result = await pickBadge({
        dropletId: targetId,
        optionId,
        userId: user.id,
        title: parsedTitle?.data,
      });
      if (!result.ok) return deny(PICK_ERRORS[result.error]);
      const { title: pickedTitle, emblemSvg } = result.data;
      return {
        ok: true,
        error: null,
        data: { dropletId: targetId, title: pickedTitle, emblemSvg },
      };
    } catch {
      return deny("failed");
    }
  });
}
