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

// Each section's dropdown (Figma "Top bar"): pages the app already has.
// Home's labels are Title Case, the same as the Home page's left nav.
const homeMenu: NavItem[] = [
  { href: "/home", label: "My Feed" },
  { href: "/home/droplets", label: "My Droplets" },
  { href: "/home/playlists", label: "My Playlists" },
  { href: "/home/voyages", label: "My Voyages" },
  { href: "/home/favorited", label: "My Favorited" },
  { href: "/home/mentor-chats", label: "Mentor Chats" },
  { href: "/home/archived", label: "Archived" },
];

const exploreMenu: NavItem[] = [
  { href: "/explore?contentType=droplets", label: "Droplets" },
  { href: "/explore?contentType=playlists", label: "Playlists" },
  { href: "/explore?contentType=voyages", label: "Voyages" },
];

const groupsMenu: NavItem[] = [
  { href: "/g/dashboard?tab=member", label: "My groups" },
  { href: "/g/dashboard?tab=creator", label: "Groups I created" },
  { href: "/g/dashboard?tab=admin", label: "Groups I administer" },
  { href: "/g/dashboard?tab=favorites", label: "Favorites" },
  { href: "/g/dashboard?tab=archived", label: "Archived" },
];

const createMenu = (user: User): NavItem[] => [
  { href: "/my-content", label: "My content" },
  { href: "/new/droplet", label: "New droplet" },
  { href: "/new/playlist", label: "New playlist" },
  {
    href: "/new/voyage",
    label: "New voyage",
    isHidden: !(
      isAuthorizedUserFaculty(user.roles) || isAuthorizedUserAdmin(user.roles)
    ),
  },
];

/**
 * One top bar for everyone (ODY-1001, Figma "Top bar"): Home, Explore,
 * Groups and Create, plus Review for editors and Admin for system admins.
 * Create takes people who can't create yet to the creator-access request.
 */
export const getMainNav = (user: User): NavItem[] => [
  // Signed-in Home is /home (middleware.ts sends "/" there)
  { href: "/home", label: "Home", menu: homeMenu },
  { href: "/explore", label: "Explore", menu: exploreMenu },
  {
    href: "/g/dashboard?tab=member",
    label: "Groups",
    activePrefix: "/g/",
    menu: groupsMenu,
  },
  canCreate(user)
    ? {
        href: "/my-content",
        label: "Create",
        activePrefix: "/new/",
        menu: visible(createMenu(user)),
      }
    : { href: "/creation-request", label: "Create" },
  { href: "/review", label: "Review", isHidden: !canReview(user) },
  {
    href: "/admin",
    label: "Admin",
    isHidden: !isAuthorizedUserAdmin(user.roles),
  },
];

function visible(items: NavItem[]) {
  return items.filter((item) => !item.isHidden);
}

export const getGeneralConfig = (user?: User): GeneralConfig => ({
  mainNav: user ? visible(getMainNav(user)) : originalNav,
});
