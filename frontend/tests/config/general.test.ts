import { getGeneralConfig } from "@/config/general";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import type { User } from "@/types";

const user = (...roles: Role[]) =>
  ({ email: "s@northeastern.edu", roles }) as unknown as User;
const labels = (items: { label: string }[]) => items.map((i) => i.label);
const BASE = ["Home", "Explore", "Groups"];

describe("getGeneralConfig (ODY-1001)", () => {
  it.each([
    ["a student", [Role.User], BASE, ["Request creator access"]],
    ["faculty", [Role.Faculty], [...BASE, "Create"], []],
    ["a content creator", [Role.ContentCreator], [...BASE, "Create"], []],
    ["a content editor", [Role.ContentEditor], [...BASE, "Review"], []],
    ["an admin", [Role.SysAdmin], [...BASE, "Create", "Review"], ["Admin"]],
  ])(
    "%s gets the bar %j and the account links %j",
    (_who, roles, bar, account) => {
      const config = getGeneralConfig(user(...roles));
      expect(labels(config.mainNav)).toEqual(bar);
      expect(labels(config.accountNav)).toEqual(account);
    },
  );

  it("links Home to the signed-in landing and keeps Groups current on group pages", () => {
    const [home, , groups] = getGeneralConfig(user(Role.User)).mainNav;
    expect(home.href).toBe("/activity");
    expect(groups.activePrefix).toBe("/g/");
  });

  it("shows only Explore when signed out", () => {
    expect(getGeneralConfig(undefined)).toEqual({
      mainNav: [{ href: "/explore", label: "Explore" }],
      accountNav: [],
    });
  });
});
