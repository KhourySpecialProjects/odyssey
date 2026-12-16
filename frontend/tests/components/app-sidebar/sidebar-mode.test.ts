import {
  sidebarCookie,
  sidebarModeFor,
} from "@/components/app-sidebar/sidebar-mode";

it.each([
  ["/home", "free"],
  ["/explore", "free"],
  ["/dashboard", "free"],
  ["/draftsman", "free"],
  ["/admin", "rail"],
  ["/admin/users", "rail"],
  ["/settings/friends", "rail"],
  ["/docs", "rail"],
  ["/docs/create/start", "rail"],
  ["/d/intro", "hidden"],
  ["/d/intro/lesson-1", "hidden"],
  ["/d/intro/present", "hidden"],
  ["/draft/d/intro", "hidden"],
])("%s is %s", (pathname, mode) => {
  expect(sidebarModeFor(pathname)).toBe(mode);
});

it("remembers the choice site-wide for a year", () => {
  expect(sidebarCookie(true)).toBe(
    "app-sidebar=collapsed; path=/; max-age=31536000; samesite=lax",
  );
  expect(sidebarCookie(false)).toMatch(/^app-sidebar=expanded;/);
});
