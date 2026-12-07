import { assertOwner, type AuthUser } from "@/lib/auth/guards";
import {
  loadDropletForWrite,
  loadLessonDroplets,
  type DropletForWrite,
} from "@/lib/auth/review-freeze";
import { isValidId } from "@/lib/auth/valid-id";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";

// Not a "use server" file: these helpers are for server code that has already
// passed `requireRole`. Read rights for droplet content (ODY-504): anyone
// signed in reads a published droplet. A draft or in-review droplet is read
// only by its authors, a System Admin or a Content Editor.
const DRAFT_READERS = [Role.SysAdmin, Role.ContentEditor];

export type ReadCheck = { ok: true } | { ok: false; error: "forbidden" };
const OK: ReadCheck = { ok: true };
const DENIED: ReadCheck = { ok: false, error: "forbidden" };

function canRead(user: AuthUser, droplet: DropletForWrite): boolean {
  if (droplet.status === "published" && !droplet.inReview) return true;
  return assertOwner(droplet.ownerIds, user, { bypassRoles: DRAFT_READERS }).ok;
}

/** Fails closed: a missing droplet or a failed lookup is `forbidden`. */
export async function checkDropletRead(
  user: AuthUser,
  dropletId: number,
): Promise<ReadCheck> {
  if (!isValidId(dropletId)) return DENIED;
  try {
    const droplet = await loadDropletForWrite(dropletId);
    return droplet && canRead(user, droplet) ? OK : DENIED;
  } catch {
    return DENIED;
  }
}

/** A lesson is readable when every droplet it belongs to is. */
export async function checkLessonRead(
  user: AuthUser,
  lessonId: number,
): Promise<ReadCheck> {
  if (!isValidId(lessonId)) return DENIED;
  try {
    const droplets = await loadLessonDroplets(lessonId);
    if (!droplets) return DENIED;
    if (droplets.length === 0) {
      return user.roles.includes(Role.SysAdmin) ? OK : DENIED;
    }
    return droplets.every((d) => canRead(user, d)) ? OK : DENIED;
  } catch {
    return DENIED;
  }
}
