import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";

/**
 * Roles that may create content or call the AI import tools (ODY-504).
 * Matches who the creation pages let in (`isContentCreator` or admin), plus
 * Content Editor, who edits any droplet.
 */
export const CONTENT_CREATING_ROLES: Role[] = [
  Role.SysAdmin,
  Role.ContentCreator,
  Role.ContentEditor,
  Role.Faculty,
];
