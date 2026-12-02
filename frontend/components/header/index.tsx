"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Keyboard, Menu, User2Icon, Users } from "lucide-react";
import { useRef, useState, type FocusEvent } from "react";

import { NAV_ITEMS as ADMIN_NAV_ITEMS } from "@/components/admin/admin-nav";
import { StreakPill } from "@/components/streaks/streak-pill";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getGeneralConfig } from "@/config/general";
import { useHideOnScroll } from "@/hooks/use-hide-on-scroll";
import type { Streak } from "@/lib/streaks";
import { cn } from "@/lib/utils";
import { AuthorizedUser, User } from "@/types";
import { DarkMode } from "../explore/dark-mode";
import { AskMentorButton } from "./ask-mentor-button";
import { HeaderSearch } from "./header-search";
import { KeyboardShortcutsDialog } from "./keyboard-shortcuts-dialog";
import { LoginButton } from "./login-button";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { profileHref, UserDropdown } from "./user-dropdown";

/** A lesson reader page, /d/<droplet>/<lesson> (not the droplet's recap). */
export const isLessonPath = (pathname: string) =>
  /^\/d\/[^/]+\/[^/]+\/?$/.test(pathname) && !/\/recap\/?$/.test(pathname);

const menuRowCls =
  "text-body text-fg hover:bg-subtle flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-medium transition-colors duration-fast";

function HomeLogo({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="block w-32 shrink-0 sm:w-auto">
      <Logo width={165} height={45} />
      <span className="sr-only">
        Odyssey, a Khoury College Learning Platform
      </span>
    </Link>
  );
}

/**
 * The one top bar (ODY-1001): Home, Explore and Groups for everyone, plus
 * Create and Review (with the queue count) for staff. Below lg the links move
 * into a slide-out menu; on phones it slides away while a lesson scrolls down.
 */
export function Header({
  user,
  authorizedUser,
  streak = null,
  reviewCount = null,
}: {
  user: User | undefined;
  authorizedUser: AuthorizedUser | null;
  /** The signed-in learner's streak; null hides the pill */
  streak?: Streak | null;
  /** Droplets waiting for review, for staff who review; null hides it */
  reviewCount?: number | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const shortcutsReturnRef = useRef<HTMLElement | null>(null);
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");
  const scrolledAway = useHideOnScroll(isLessonPath(pathname));
  const hidden = scrolledAway && !menuOpen && !focusWithin;

  const { mainNav, accountNav } = getGeneralConfig(user);
  const counts = { "/review": reviewCount };
  const closeMenu = () => setMenuOpen(false);

  const openShortcuts = (from: HTMLElement | null) => {
    shortcutsReturnRef.current = from;
    setMenuOpen(false);
    setShortcutsOpen(true);
  };

  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setFocusWithin(false);
    }
  };

  return (
    <header
      data-hidden={hidden || undefined}
      onFocus={() => setFocusWithin(true)}
      onBlur={onBlur}
      className={cn(
        "bg-surface sticky top-0 z-50 border-b",
        "duration-base transition-transform ease-out motion-reduce:transition-none",
        hidden && "max-md:-translate-y-full",
      )}
    >
      <div className="flex items-center gap-3 px-4 py-3 lg:gap-8 lg:px-6">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button
              ref={menuButtonRef}
              variant="ghost"
              size="icon"
              className="shrink-0 lg:hidden"
              aria-label="Open menu"
            >
              <Menu aria-hidden className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="flex flex-col gap-4 overflow-y-auto"
          >
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <HomeLogo onClick={closeMenu} />
            <nav aria-label="Main">
              <NavLinks
                items={mainNav}
                variant="menu"
                counts={counts}
                onLinkClick={closeMenu}
              />
            </nav>

            {user && (
              <ul className="flex flex-col gap-1 border-t pt-4">
                <li>
                  <Link
                    href={profileHref(user)}
                    onClick={closeMenu}
                    className={menuRowCls}
                  >
                    <User2Icon aria-hidden className="h-4 w-4" />
                    Profile
                  </Link>
                </li>
                <li>
                  <Link
                    href="/settings/friends"
                    onClick={closeMenu}
                    className={menuRowCls}
                  >
                    <Users aria-hidden className="h-4 w-4" />
                    Friends
                  </Link>
                </li>
                {accountNav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={closeMenu}
                      className={cn(menuRowCls, "pl-10")}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => openShortcuts(menuButtonRef.current)}
                    className={menuRowCls}
                  >
                    <Keyboard aria-hidden className="h-4 w-4" />
                    Keyboard shortcuts
                  </button>
                </li>
              </ul>
            )}

            {isAdminRoute && (
              <nav aria-label="Admin" className="border-t pt-4">
                <ul className="flex flex-col gap-1">
                  {ADMIN_NAV_ITEMS.map((item) => {
                    const active =
                      pathname === item.href ||
                      (item.href !== "/admin" &&
                        pathname.startsWith(item.href));
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={closeMenu}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            menuRowCls,
                            active &&
                              "bg-accent-soft text-accent-text font-semibold",
                          )}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}

            <div className="mt-auto pt-4 sm:hidden">
              <DarkMode />
            </div>
          </SheetContent>
        </Sheet>

        <HomeLogo />

        <nav aria-label="Main" className="hidden lg:block">
          <NavLinks items={mainNav} counts={counts} />
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <HeaderSearch links={mainNav} />
          <AskMentorButton />
          {user ? (
            <>
              {streak && <StreakPill streak={streak} />}
              <UserDropdown
                user={user}
                authorizedUser={authorizedUser}
                accountNav={accountNav}
                triggerRef={accountButtonRef}
                onOpenShortcuts={() => openShortcuts(accountButtonRef.current)}
              />
            </>
          ) : (
            <LoginButton />
          )}
        </div>
      </div>

      <KeyboardShortcutsDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        returnFocusRef={shortcutsReturnRef}
      />
    </header>
  );
}
