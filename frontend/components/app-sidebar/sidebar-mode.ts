/** Remembers whether the signed-in user collapsed the app sidebar (ODY-1052). */
export const APP_SIDEBAR_COOKIE = "app-sidebar";

/**
 * - `free`: the sidebar shows as the user left it, expanded or collapsed.
 * - `rail`: it starts collapsed beside a page's own side menu (Admin,
 *   Settings, Docs). Expanding it there lasts until the user leaves those pages.
 * - `hidden`: pages that bring their own full-height sidebar (the droplet
 *   reader and presentation under /d, the editor under /draft).
 */
export type SidebarMode = "free" | "rail" | "hidden";

const HIDDEN_ROUTES = ["/d", "/draft"];
const RAIL_ROUTES = ["/admin", "/settings", "/docs"];

function isUnder(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function sidebarModeFor(pathname: string): SidebarMode {
  if (HIDDEN_ROUTES.some((route) => isUnder(pathname, route))) return "hidden";
  if (RAIL_ROUTES.some((route) => isUnder(pathname, route))) return "rail";
  return "free";
}

/** The `document.cookie` string that remembers the choice for a year. */
export function sidebarCookie(collapsed: boolean): string {
  const value = collapsed ? "collapsed" : "expanded";
  return `${APP_SIDEBAR_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
}
