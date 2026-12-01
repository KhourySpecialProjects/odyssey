import {
  isAuthorizedUserAdmin,
  isAuthorizedUserFaculty,
  isContentCreator,
  isContentEditor,
} from "@/lib/utils";
import { GeneralConfig, NavItem, User } from "@/types";

export const originalNav: NavItem[] = [{ href: "/explore", label: "Explore" }];

export const canCreate = (user: User) =>
  isContentCreator(user.roles) ||
  isAuthorizedUserAdmin(user.roles) ||
  isAuthorizedUserFaculty(user.roles);

export const canReview = (user: User) =>
  isContentEditor(user.roles) || isAuthorizedUserAdmin(user.roles);

/** One top bar for everyone; staff also get Create and Review (ODY-1001). */
export const getMainNav = (user: User): NavItem[] => [
  // Signed-in Home is /activity (middleware.ts sends "/" there)
  { href: "/activity", label: "Home" },
  { href: "/explore", label: "Explore" },
  { href: "/g/dashboard?tab=member", label: "Groups", activePrefix: "/g/" },
  { href: "/my-content", label: "Create", isHidden: !canCreate(user) },
  { href: "/review", label: "Review", isHidden: !canReview(user) },
];

/** Links that left the bar for the account menu. */
export const getAccountNav = (user: User): NavItem[] => [
  {
    href: "/admin",
    label: "Admin",
    isHidden: !isAuthorizedUserAdmin(user.roles),
  },
  {
    href: "/creation-request",
    label: "Request creator access",
    isHidden: !(
      user?.roles?.some((role) => role === "User") &&
      !user?.roles?.some((role) =>
        ["Content Creator", "Faculty", "System Admin"].includes(role),
      )
    ),
  },
];

const visible = (items: NavItem[]) => items.filter((item) => !item.isHidden);

export const getGeneralConfig = (user?: User): GeneralConfig => ({
  mainNav: user ? visible(getMainNav(user)) : originalNav,
  accountNav: user ? visible(getAccountNav(user)) : [],
});
