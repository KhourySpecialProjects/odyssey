import "server-only";
import { fetchAPI } from "@/lib/utils";
import { AuthorizedUserAdminRoles } from "@/lib/globals";
import type { AuthUser } from "@/lib/auth/guards";

export type ProfileTarget = {
  id: number;
  isPublic?: boolean;
  blocked: { id: number }[];
  was_blocked: { id: number }[];
};

/**
 * Reads whose subject is a profile (friends, activity) allow the owner, a
 * System Admin, or anyone when the profile is public: the same rule the
 * profile page applies. Returns the target as Strapi has it (fresh, never
 * the client's copy), or null when the caller may not see it.
 */
export async function canViewProfile(
  viewer: AuthUser,
  targetId: number,
): Promise<ProfileTarget | null> {
  if (!Number.isInteger(targetId) || targetId <= 0) return null;
  const [target] = await fetchAPI<Partial<ProfileTarget>[]>(
    "/authorized-users",
    {
      urlParams: {
        filters: { id: { $eq: targetId } },
        fields: ["id", "isPublic"],
        populate: {
          blocked: { fields: ["id"] },
          was_blocked: { fields: ["id"] },
        },
        pagination: { pageSize: 1, page: 1 },
      },
      cache: "no-store",
    },
  );
  if (!target?.id) return null;
  const allowed =
    target.id === viewer.id ||
    target.isPublic === true ||
    AuthorizedUserAdminRoles.some((r) => viewer.roles.includes(r));
  if (!allowed) return null;
  return {
    id: target.id,
    isPublic: target.isPublic,
    blocked: target.blocked ?? [],
    was_blocked: target.was_blocked ?? [],
  };
}
