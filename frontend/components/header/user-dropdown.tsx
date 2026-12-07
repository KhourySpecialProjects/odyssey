"use client";
import { getInitials, condenseRoleTitles } from "@/lib/utils";
import { AuthorizedUser, User } from "@/types";
import {
  ChevronDownIcon,
  Keyboard,
  LogOutIcon,
  Settings,
  User2Icon,
  Users,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import type { Ref } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

/** The signed-in user's profile page, from their email's local part. */
export const profileHref = (user: User) =>
  `/prof/${user.email?.replace("@northeastern.edu", "") || ""}`;

export function UserDropdown({
  user,
  authorizedUser,
  onOpenShortcuts,
  triggerRef,
}: {
  user: User;
  authorizedUser: AuthorizedUser | null;
  onOpenShortcuts?: () => void;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          className="group hover:bg-subtle focus-visible:outline-focus duration-fast flex shrink-0 items-center gap-1 rounded-lg p-1 transition-colors select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {/* Figma "Avatar": a 32px brand-tinted initials circle */}
          <Avatar variant="round" className="h-8 w-8">
            <AvatarImage
              src={authorizedUser?.profilePhoto || user?.image || undefined}
            />
            <AvatarFallback className="bg-avatar-brand-bg text-avatar-brand-fg text-label dark:bg-avatar-brand-bg dark:text-avatar-brand-fg font-semibold">
              {user.name ? (
                getInitials(user.name).slice(0, 2)
              ) : (
                <User2Icon className="h-4 w-4" />
              )}
            </AvatarFallback>
          </Avatar>
          <span className="sr-only">Account menu</span>
          <ChevronDownIcon
            aria-hidden="true"
            className="trigger-icon text-muted h-3.5 w-3.5"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="mb-3 min-w-[220px]">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm leading-none font-semibold">
              {user.name} {user.nuid ? ` (${user.nuid})` : ""}
            </p>
            <p className="text-muted-foreground text-xs leading-none">
              {user.email}
            </p>
            <p className="text-muted-foreground max-w-40 text-xs leading-none">
              Role(s): {condenseRoleTitles(user.roles)}
            </p>
            <p className="text-muted-foreground mt-1 text-xs leading-none">
              v{process.env.NEXT_PUBLIC_APP_VERSION ?? "dev"}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild data-testid="profile-link">
          <Link href={profileHref(user)}>
            <User2Icon className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings/friends">
            <Users className="mr-2 h-4 w-4" />
            <span>Friends</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild data-testid="settings-link">
          <Link href="/settings">
            <Settings className="mr-2 h-4 w-4" />
            <span>Settings</span>
          </Link>
        </DropdownMenuItem>
        {onOpenShortcuts && (
          <DropdownMenuItem onSelect={onOpenShortcuts}>
            <Keyboard className="mr-2 h-4 w-4" />
            <span>Keyboard shortcuts</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            signOut({
              callbackUrl: "/",
              redirect: true,
            });
          }}
        >
          <LogOutIcon className="mr-2 h-4 w-4" />
          <span>Log Out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
