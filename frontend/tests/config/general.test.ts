import { getGeneralConfig } from "@/config/general";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import type { User } from "@/types";

const user = (...roles: Role[]) =>
  ({ email: "s@northeastern.edu", roles }) as unknown as User;
const labels = (items: { label: string }[] = []) => items.map((i) => i.label);
const BASE = ["Home", "Explore", "Groups", "Create"];
const navFor = (...roles: Role[]) => getGeneralConfig(user(...roles)).mainNav;
const createFor = (...roles: Role[]) =>
  navFor(...roles).find((item) => item.label === "Create")!;

describe("getGeneralConfig (ODY-1001, Figma Top bar)", () => {
  it.each([
    ["a student", [Role.User], BASE],
    ["faculty", [Role.Faculty], BASE],
    ["a content editor", [Role.ContentEditor], [...BASE, "Review"]],
    ["an admin", [Role.SysAdmin], [...BASE, "Review", "Admin"]],
  ])("%s gets %j", (_who, roles, bar) => {
    expect(labels(navFor(...roles))).toEqual(bar);
  });

  it("sends people who can't create yet to the creator-access request", () => {
    expect(createFor(Role.User)).toEqual({
      href: "/creation-request",
      label: "Create",
    });
  });

  it.each([
    [
      "a content creator",
      [Role.ContentCreator],
      ["My content", "New droplet", "New playlist"],
    ],
    [
      "faculty",
      [Role.Faculty],
      ["My content", "New droplet", "New playlist", "New voyage"],
    ],
  ])("gives %s Create's menu %j", (_who, roles, menu) => {
    expect(labels(createFor(...roles).menu)).toEqual(menu);
  });

  it("gives Home, Explore and Groups their pages, and keeps Groups current on group pages", () => {
    const [home, explore, groups] = navFor(Role.User);
    expect(home.href).toBe("/home");
    // Title Case, the same as the Home page's left nav
    expect(labels(home.menu)).toEqual([
      "My Feed",
      "My Droplets",
      "My Playlists",
      "My Voyages",
      "Badges",
      "My Favorited",
      "Mentor Chats",
      "Archived",
    ]);
    expect(explore.menu?.[0].href).toBe("/explore?contentType=droplets");
    expect(groups.href).toBe("/g/dashboard");
    expect(groups.activePrefix).toBe("/g/");
  });

  // The Groups page has no tabs since ODY-1038 (ODY-1043)
  it.each([
    ["a student", [Role.User], ["My Groups"]],
    ["a content creator", [Role.ContentCreator], ["My Groups", "Create Group"]],
    ["faculty", [Role.Faculty], ["My Groups", "Create Group"]],
  ])("gives %s Groups' menu %j", (_who, roles, menu) => {
    const groups = navFor(...roles).find((item) => item.label === "Groups")!;
    expect(labels(groups.menu)).toEqual(menu);
    expect(groups.menu?.map((i) => i.href)).toEqual(
      ["/g/dashboard", "/g/management"].slice(0, menu.length),
    );
  });

  it("shows only Explore when signed out", () => {
    expect(getGeneralConfig(undefined)).toEqual({
      mainNav: [{ href: "/explore", label: "Explore" }],
    });
  });
});
