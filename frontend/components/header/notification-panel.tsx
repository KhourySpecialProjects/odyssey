"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CheckCheck, Megaphone } from "lucide-react";
import { toast } from "sonner";
import type { Announcement } from "@/types";
import {
  fetchAnnouncements,
  getUnreadAnnouncementCount,
  markAnnouncementRead,
} from "@/lib/requests/feed";
import {
  muteReminder,
  snoozeReminder,
  undoReminder,
} from "@/lib/requests/reminders";
import { REMINDER_RULES } from "@/lib/reminder-rules";
import { feedColorFor } from "@/lib/feed-colors";
import { cn } from "@/lib/utils";
import {
  FEED_CHANGED_EVENT,
  useFeedUnreadStore,
} from "@/stores/feed-unread-store";
import { useStreakFeedCard } from "@/components/streaks/streak-feed-card";
import { TYPE_ICONS } from "@/components/feed/feed-block";
import {
  FeedRowAvatar,
  FeedRowIcon,
  FeedTime,
} from "@/components/feed/feed-row";
import {
  ReminderCard,
  type RemindLaterChoice,
} from "@/components/feed/reminder-card";
import {
  FILTER_VALUES,
  toFeedRoles,
} from "@/components/feed/feed-filter-params";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

/** Rows shown before "View all activity" */
export const PANEL_LIMIT = 10;

const DEFAULT_ROLES = toFeedRoles(FILTER_VALUES);

const safe = <T extends { ok: boolean }>(promise: Promise<T>) =>
  promise.catch(() => ({ ok: false as const, error: "network", data: null }));

/** Lower or raise the bell, and tell an open My Feed to refetch */
function feedChanged(delta: number) {
  useFeedUnreadStore.getState().adjustShownCount(delta);
  window.dispatchEvent(new Event(FEED_CHANGED_EVENT));
}

/**
 * Set the badge from the server instead of undoing a step: an open My Feed
 * recounts on the event, otherwise the server copy is re-read.
 */
function resyncCount() {
  window.dispatchEvent(new Event(FEED_CHANGED_EVENT));
  if (useFeedUnreadStore.getState().feedCount !== null) return;
  getUnreadAnnouncementCount(DEFAULT_ROLES)
    .then((count) => {
      if (count !== null) useFeedUnreadStore.getState().setServerCount(count);
    })
    .catch(() => {});
}

const newestFirst = (a: Announcement, b: Announcement) =>
  new Date(b.firstCreated).getTime() - new Date(a.firstCreated).getTime();

/** Where a notification row goes */
export function notificationHref(a: Announcement): string {
  if (a.type === "playlist" && a.playlist?.slug) return `/p/${a.playlist.slug}`;
  if (a.type === "group" && a.group?.slug) return `/g/${a.group.slug}`;
  if (a.droplet?.slug) return `/d/${a.droplet.slug}`;
  return "/home";
}

/** The bell's popover: unread activity (My Feed's default filters), newest first */
export function NotificationPanel({
  userId,
  unreadCount,
  zone,
}: {
  userId: number;
  unreadCount: number;
  /** The learner's IANA zone for row times */
  zone?: string;
}) {
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const streakCard = useStreakFeedCard(userId, "unread");
  const listRef = useRef<HTMLDivElement>(null);
  // A fetch is dropped if a change started after it, or a write is still in flight
  const mutations = useRef(0);
  const pending = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const itemCount = useRef(0);
  useEffect(() => {
    itemCount.current = items?.length ?? 0;
  }, [items]);

  // `quiet`: a refresh after a write, which keeps the list if it fails
  const load = useCallback((quiet = false) => {
    let ignore = false;
    const mutationsAtStart = mutations.current;
    setFailed(false);
    fetchAnnouncements(1, DEFAULT_ROLES)
      .then(({ data, pagination }) => {
        if (ignore || pending.current || mutations.current !== mutationsAtStart)
          return;
        setItems(Array.isArray(data) ? data : []);
        setTotal(pagination.total);
      })
      .catch(() => {
        if (!ignore && (!quiet || itemCount.current === 0)) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, []);
  useEffect(() => load(), [load]);

  /** After a write settles, re-read the list (backfilling past the first page) */
  const settled = () => {
    pending.current -= 1;
    if (mounted.current && !pending.current) load(true);
  };

  // Keyboard focus would fall to <body> when the focused row unmounts.
  const moveFocusFrom = (id: number) => {
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-announcement-id="${id}"]`,
    );
    if (!row?.contains(document.activeElement)) return;
    const next = (
      row.nextElementSibling ?? row.previousElementSibling
    )?.querySelector<HTMLElement>("a[href], button:not(:disabled)");
    (next ?? listRef.current)?.focus();
  };

  const remove = (id: number) => {
    mutations.current += 1;
    pending.current += 1;
    moveFocusFrom(id);
    const removed = items?.find((a) => a.id === id);
    setItems((prev) => prev && prev.filter((a) => a.id !== id));
    setTotal((t) => t - 1);
    feedChanged(-1);
    // A refused write: put the row back in newest-first order, recount the badge
    return () => {
      mutations.current += 1;
      if (removed) {
        setItems((prev) =>
          !prev || prev.some((a) => a.id === id)
            ? prev
            : [...prev, removed].sort(newestFirst),
        );
        setTotal((t) => t + 1);
      }
      resyncCount();
    };
  };

  const markRead = async (id: number) => {
    const restore = remove(id);
    const result = await markAnnouncementRead(id).catch(() => ({
      success: false,
    }));
    if (!result.success) {
      restore();
      toast.error("Failed to mark as read");
    }
    settled();
  };

  const remindLater = async (id: number, choice: RemindLaterChoice) => {
    const name =
      items?.find((a) => a.id === id)?.droplet?.name ?? "this droplet";
    const restore = remove(id);
    const result =
      choice === "stop"
        ? await safe(muteReminder(id))
        : await safe(snoozeReminder(id, choice));
    if (!result.ok) {
      restore();
      toast.error("Couldn't update this reminder");
      settled();
      return;
    }
    settled();
    const undo = async () => {
      mutations.current += 1;
      pending.current += 1;
      const undone = await safe(undoReminder(id));
      if (!undone.ok) toast.error("Couldn't undo");
      resyncCount();
      settled();
    };
    toast.success(
      choice !== "stop" && result.data ? (
        <>
          Got it. We&apos;ll remind you about <b>{name}</b> on{" "}
          {result.data.dateLabel}.
        </>
      ) : (
        <>
          Got it. We won&apos;t remind you about <b>{name}</b> for{" "}
          {REMINDER_RULES.muteDays} days.
        </>
      ),
      { action: { label: "Undo", onClick: undo }, duration: 8000 },
    );
  };

  const shown = items?.slice(0, PANEL_LIMIT) ?? [];
  const more = Math.max(0, total - shown.length);

  let body;
  if (failed) {
    body = (
      <div className="text-ui text-muted px-4 py-8 text-center">
        <p>Couldn&apos;t load notifications.</p>
        <button
          type="button"
          onClick={() => load()}
          className="text-accent-text hover:text-accent-text-hover focus-visible:outline-focus mt-2 rounded-sm font-medium focus-visible:outline focus-visible:outline-2"
        >
          Try again
        </button>
      </div>
    );
  } else if (items === null || (shown.length === 0 && total > 0)) {
    // Also while a backfill fetches rows past the first page
    body = (
      <ul aria-busy="true" aria-label="Loading notifications">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex gap-3 px-4 py-3">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2 py-0.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-24" />
            </div>
          </li>
        ))}
      </ul>
    );
  } else if (shown.length === 0 && !streakCard) {
    // Only reached once the server reports nothing unread
    body = (
      <EmptyState
        icon={<CheckCheck className="text-muted size-6" aria-hidden="true" />}
        title="You're all caught up"
        message="New activity from your droplets, groups and friends shows up here."
      />
    );
  } else {
    body = (
      <ul aria-label="Unread notifications" className="divide-y">
        {streakCard}
        {shown.map((a) =>
          a.type === "reminder" && a.droplet ? (
            <ReminderCard
              key={a.id}
              announcement={a}
              zone={zone}
              onMarkRead={markRead}
              onRemindLater={remindLater}
            />
          ) : (
            <NotificationRow
              key={a.id}
              announcement={a}
              zone={zone}
              onMarkRead={() => markRead(a.id)}
            />
          ),
        )}
      </ul>
    );
  }

  return (
    <div className="flex max-h-[min(36rem,calc(100dvh-5rem))] flex-col">
      <div className="flex items-baseline justify-between gap-3 border-b px-4 py-3">
        <h2 className="text-ui text-fg font-semibold">Notifications</h2>
        {unreadCount > 0 && (
          <span className="text-meta text-muted tabular-nums">
            {unreadCount} unread
          </span>
        )}
      </div>
      <div
        ref={listRef}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto outline-none"
      >
        {body}
      </div>
      <div className="border-t p-1.5">
        <Link
          href="/home"
          className="text-ui text-accent-text hover:bg-subtle hover:text-accent-text-hover focus-visible:outline-focus block rounded-lg px-3 py-2 text-center font-medium focus-visible:outline focus-visible:outline-2"
        >
          {more > 0 ? `View all activity (${more} more)` : "View all activity"}
        </Link>
      </div>
    </div>
  );
}

/** A compact, clickable notification: opens its page and marks it read */
function NotificationRow({
  announcement: a,
  zone,
  onMarkRead,
}: {
  announcement: Announcement;
  zone?: string;
  onMarkRead: () => void;
}) {
  const person =
    (a.type === "friend" || a.type === "kudos") && a.authorized_user;
  const personName = person
    ? [person.firstName, person.lastName].filter(Boolean).join(" ").trim() ||
      person.email ||
      ""
    : "";
  const Icon = TYPE_ICONS[a.type] ?? Megaphone;
  const colors = feedColorFor(a.type);
  const text = a.content.replace(/\.\s+Click\s+to\s+give\s+kudos!$/i, ".");

  return (
    <li
      data-announcement-id={a.id}
      className={cn(
        "group hover:bg-subtle relative flex gap-3 border-l-4 py-3 pr-2 pl-3 transition-colors",
        colors.row,
      )}
    >
      {person && personName ? (
        <FeedRowAvatar id={person.id} name={personName} />
      ) : (
        <FeedRowIcon className={colors.icon}>
          <Icon size={16} />
        </FeedRowIcon>
      )}
      <div className="min-w-0 flex-1">
        <Link
          href={notificationHref(a)}
          onClick={onMarkRead}
          className="text-ui text-fg focus-visible:outline-focus line-clamp-3 rounded-sm break-words after:absolute after:inset-0 focus-visible:outline focus-visible:outline-2"
        >
          {text}
        </Link>
        <div className="text-meta text-muted mt-0.5">
          <FeedTime value={a.firstCreated} zone={zone} />
        </div>
      </div>
      <button
        type="button"
        onClick={onMarkRead}
        aria-label="Mark as read"
        title="Mark as read"
        className="text-muted hover:bg-surface hover:text-fg focus-visible:outline-focus relative z-10 self-start rounded-md p-1.5 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:outline focus-visible:outline-2 [@media(hover:hover)]:opacity-0"
      >
        <Check size={16} aria-hidden="true" />
      </button>
    </li>
  );
}
