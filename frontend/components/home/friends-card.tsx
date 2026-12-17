"use client";

import { IconUserPlus } from "@tabler/icons-react";
import Link from "next/link";
import type { AuthorizedUser } from "@/types";
import { getInitials } from "@/lib/utils";
import { FriendRequestFeedBlock } from "../friends/friend-request-feed-block";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { HomePanel } from "./home-panel";

const FRIENDS_SHOWN = 10;
const REQUESTS_SHOWN = 3;

/** Home's Friends card: pending requests, up to 10 friends and a way to find more. */
export function FriendsCard({ authUser }: { authUser: AuthorizedUser }) {
  const pendingRequests = (authUser.received_requests || []).filter(
    (req) =>
      !authUser.blocked?.some((b) => b.id === req.id) &&
      !authUser.was_blocked?.some((b) => b.id === req.id),
  );
  const friendUsers = (authUser.friendships || [])
    .flatMap((f) => f.authorized_users || [])
    .filter((u) => u.id !== authUser.id);

  return (
    <HomePanel
      title="Friends"
      action={
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Friend actions"
            className="text-muted hover:bg-subtle focus-visible:outline-focus rounded-full p-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <IconUserPlus className="h-4 w-4" stroke={1.75} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem asChild>
              <Link href="/settings/friends">Manage Friends</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      {pendingRequests.length > 0 && (
        <div className="mb-4">
          <p className="text-muted mb-2 text-xs font-semibold tracking-wide uppercase">
            Pending Requests ({pendingRequests.length})
          </p>
          <ul className="space-y-2">
            {pendingRequests.slice(0, REQUESTS_SHOWN).map((request) => (
              <li key={request.id}>
                <FriendRequestFeedBlock user={authUser} request={request} />
              </li>
            ))}
          </ul>
          {pendingRequests.length > REQUESTS_SHOWN && (
            <Link
              href="/settings/friends?tab=recieved_requests"
              className="text-accent-text mt-2 block text-center text-xs hover:underline"
            >
              View all {pendingRequests.length} requests
            </Link>
          )}
          <div className="mt-3 border-t" />
        </div>
      )}

      {friendUsers.length > 0 ? (
        <>
          <ul className="space-y-1">
            {friendUsers.slice(0, FRIENDS_SHOWN).map((friend) => (
              <li key={friend.id}>
                <Link
                  href={`/prof/${friend.email?.replace("@northeastern.edu", "")}`}
                  className="hover:bg-subtle flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors"
                >
                  <Avatar variant="round" size="xs">
                    <AvatarImage src={friend.profilePhoto || undefined} />
                    <AvatarFallback className="text-xs">
                      {getInitials(`${friend.firstName} ${friend.lastName}`)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-ink truncate text-sm">
                    {friend.firstName} {friend.lastName}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {friendUsers.length > FRIENDS_SHOWN && (
            <Link
              href="/settings/friends"
              className="text-accent-text mt-1 block text-center text-xs hover:underline"
            >
              View all {friendUsers.length} friends
            </Link>
          )}
        </>
      ) : (
        <p className="text-muted text-sm">
          No friends yet. Add classmates to see what they&apos;re learning.
        </p>
      )}

      <Button asChild variant="outline" size="sm" block className="mt-4">
        <Link href="/settings/friends?tab=suggestions">Find friends</Link>
      </Button>
    </HomePanel>
  );
}
