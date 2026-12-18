"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnnouncementType, Announcement, AuthorizedUser } from "@/types";
import { FeedBlock } from "./feed-block";
import {
  useStreakFeedCard,
  useStreakUnread,
} from "@/components/streaks/streak-feed-card";
import {
  type FeedPage,
  fetchAnnouncements,
  getUnreadAnnouncementCount,
  markAnnouncementRead,
  markAnnouncementUnread,
} from "@/lib/requests/feed";
import { toast } from "sonner";
import { CheckCheck, Inbox, ListFilter } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { feedListClass } from "./feed-row";
import { FILTER_VALUES, toFeedRoles } from "./feed-filter-params";
import {
  FEED_CHANGED_EVENT,
  useFeedUnreadStore,
} from "@/stores/feed-unread-store";
import {
  checkMyReminder,
  muteReminder,
  snoozeReminder,
  undoReminder,
} from "@/lib/requests/reminders";
import { REMINDER_RULES } from "@/lib/reminder-rules";
import type { RemindLaterChoice } from "./reminder-card";

type Tab = "unread" | "read";

/** Page 1 of the Unread tab, rendered on the server for `roles`. */
export type InitialFeed = {
  roles: AnnouncementType[];
  page: FeedPage;
};

const sameRoles = (a: AnnouncementType[], b: AnnouncementType[]) =>
  a.length === b.length && a.every((role, i) => role === b[i]);

const DEFAULT_ROLES = toFeedRoles(FILTER_VALUES);

const safe = <T extends { ok: boolean }>(promise: Promise<T>) =>
  promise.catch(() => ({ ok: false as const, error: "network", data: null }));
const paramsKey = (tab: Tab, page: number, roles: AnnouncementType[]) =>
  `${tab}|${page}|${roles.join(",")}`;

export function FeedClient({
  selectedRoles,
  authUser,
  initialFeed,
  pending = false,
}: {
  selectedRoles: AnnouncementType[];
  authUser: AuthorizedUser;
  /** Server-rendered first page; used instead of fetching on mount. */
  initialFeed?: InitialFeed;
  /** Suspense fallback while the initial feed streams in: don't fetch. */
  pending?: boolean;
}) {
  // Captured once: later server re-renders (after an action revalidates)
  // send a fresh initialFeed, but by then this component owns the list.
  const [seed] = useState(() =>
    initialFeed && sameRoles(initialFeed.roles, selectedRoles)
      ? initialFeed.page
      : undefined,
  );
  const [tab, setTab] = useState<Tab>("unread");
  const [currentPage, setCurrentPage] = useState(1);
  const [roles, setRoles] = useState(selectedRoles);
  const [announcements, setAnnouncements] = useState<Announcement[]>(
    seed?.data ?? [],
  );
  const [isLoading, setIsLoading] = useState(
    pending || (!seed && selectedRoles.length > 0),
  );
  const [totalPages, setTotalPages] = useState(seed?.pagination.pageCount ?? 1);
  // A silent refresh keeps the current list on screen instead of a spinner.
  const [refresh, setRefresh] = useState({ key: 0, silent: false });
  const seedParams = seed ? paramsKey("unread", 1, selectedRoles) : null;
  const seededParams = useRef(seedParams);
  const lastParams = useRef(seedParams);
  // Bumped on every read/unread change so fetches started before it are
  // dropped instead of resurrecting the optimistically removed item.
  const mutations = useRef(0);
  // The learner's latest streak icon (ODY-919), atop the first page
  const scrollRef = useRef<HTMLDivElement>(null);
  // Where focus goes once a removed card unmounts (an element, or the list)
  const focusAfterRemoval = useRef<HTMLElement | "list" | null>(null);
  const streakCard = useStreakFeedCard(authUser.id, tab, currentPage === 1);
  // The Unread tab's count is the sidebar badge's: the filters' unread
  // announcements (or the layout's count before any change), plus the streak.
  const unreadAnnouncements = useFeedUnreadStore(
    (s) => s.feedCount ?? s.serverCount,
  );
  const streakUnread = useStreakUnread(authUser.id);
  const unreadCount =
    unreadAnnouncements === null
      ? undefined
      : Math.max(0, unreadAnnouncements) + (streakUnread ? 1 : 0);

  // Compared by value so a re-created array doesn't refetch. Resetting the
  // page here (not in an effect) avoids fetching the old page for new filters.
  if (!sameRoles(roles, selectedRoles)) {
    setRoles(selectedRoles);
    setCurrentPage(1);
  }

  // Friend and kudos announcements are scoped to friends server-side, so a
  // changed friend list (e.g. a request accepted in the sidebar) refetches.
  const friendsKey = useMemo(
    () =>
      (authUser.friendships ?? [])
        .flatMap((f) => (f.authorized_users ?? []).map((u) => u.id))
        .filter((id) => id !== authUser.id)
        .sort((a, b) => a - b)
        .join(","),
    [authUser],
  );
  const [seenFriendsKey, setSeenFriendsKey] = useState(friendsKey);
  if (friendsKey !== seenFriendsKey) {
    setSeenFriendsKey(friendsKey);
    setRefresh((r) => ({ key: r.key + 1, silent: true }));
  }

  useEffect(() => {
    if (pending) return;
    const params = paramsKey(tab, currentPage, roles);
    if (params === seededParams.current && refresh.key === 0) return;
    seededParams.current = null;
    const silent = refresh.silent && params === lastParams.current;
    lastParams.current = params;

    if (roles.length === 0) {
      setAnnouncements([]);
      setTotalPages(1);
      setIsLoading(false);
      return;
    }
    let ignore = false;
    const mutationsAtStart = mutations.current;
    const load = async () => {
      if (!silent) setIsLoading(true);
      try {
        const { data, pagination } = await fetchAnnouncements(
          currentPage,
          roles,
          { archived: tab === "read" },
        );
        if (ignore || mutations.current !== mutationsAtStart) return;
        const lastPage = Math.max(1, pagination.pageCount);
        if (currentPage > lastPage) {
          // This page emptied out, e.g. its last item was marked read.
          setCurrentPage(lastPage);
          return;
        }
        setAnnouncements(Array.isArray(data) ? data : []);
        setTotalPages(pagination.pageCount);
        setIsLoading(false);
      } catch (error) {
        if (ignore) return;
        console.error("Error loading initial announcements:", error);
        setIsLoading(false);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [pending, currentPage, roles, tab, refresh]);

  // The badge follows the filters (on either tab) while this is mounted. The
  // layout's count already covers the default filters before any change.
  useEffect(() => {
    if (pending) return;
    const { setFeedCount } = useFeedUnreadStore.getState();
    if (refresh.key === 0 && sameRoles(roles, DEFAULT_ROLES)) {
      setFeedCount(null);
      return;
    }
    if (roles.length === 0) {
      setFeedCount(0);
      return;
    }
    let ignore = false;
    const mutationsAtStart = mutations.current;
    getUnreadAnnouncementCount(roles)
      .then((count) => {
        // null = the count failed, so keep what the badge shows
        if (count !== null && !ignore && mutations.current === mutationsAtStart)
          setFeedCount(count);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [pending, roles, refresh]);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      useFeedUnreadStore.getState().setFeedCount(null);
    };
  }, []);

  // The header's notification panel changed read state: refetch list and count.
  useEffect(() => {
    const onChange = () => {
      mutations.current += 1;
      setRefresh((r) => ({ key: r.key + 1, silent: true }));
    };
    window.addEventListener(FEED_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(FEED_CHANGED_EVENT, onChange);
  }, []);

  // Once per mount, when not pending (ODY-931). A raise refetches the list and, through
  // the effect above, recounts the badge. A repeat call just answers "today".
  const checkedReminder = useRef(false);
  useEffect(() => {
    if (pending || checkedReminder.current) return;
    checkedReminder.current = true;
    checkMyReminder()
      .then((result) => {
        if (result.data?.raised) {
          setRefresh((r) => ({ key: r.key + 1, silent: true }));
        }
      })
      .catch(() => {});
  }, [pending]);

  // Keyboard focus would fall to <body> when the card unmounts.
  useEffect(() => {
    const target = focusAfterRemoval.current;
    if (!target) return;
    focusAfterRemoval.current = null;
    const next =
      target !== "list" && target.isConnected
        ? target.querySelector<HTMLElement>("a[href], button:not(:disabled)")
        : null;
    (next ?? scrollRef.current)?.focus();
  }, [announcements]);

  const selectTab = (next: Tab) => {
    if (next === tab) return;
    setTab(next);
    setCurrentPage(1);
  };

  const updateReadState = async (
    id: number,
    update: (id: number) => Promise<{ success: boolean; error?: unknown }>,
    errorMessage: string,
  ) => {
    mutations.current += 1;
    const delta = tab === "unread" ? -1 : 1;
    useFeedUnreadStore.getState().adjustFeedCount(delta);
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    const result = await update(id);
    if (!result.success) {
      // After unmount the override is gone, so a rollback would recreate it wrongly
      if (mounted.current)
        useFeedUnreadStore.getState().adjustFeedCount(-delta);
      toast.error(
        typeof result.error === "string" && result.error
          ? result.error
          : errorMessage,
      );
    }
    // Re-sync with the server: on success this quietly backfills the page;
    // on failure it restores the item behind the spinner.
    setRefresh((r) => ({ key: r.key + 1, silent: result.success }));
  };

  const handleMarkRead = (id: number) =>
    updateReadState(id, markAnnouncementRead, "Failed to mark as read");

  const handleMarkUnread = (id: number) =>
    updateReadState(id, markAnnouncementUnread, "Failed to mark as unread");

  const handleUndo = async (id: number) => {
    mutations.current += 1;
    const result = await safe(undoReminder(id));
    if (!result.ok) toast.error("Couldn't undo");
    // Skip the badge once unmounted (Undo pressed after leaving My Feed)
    else if (mounted.current) useFeedUnreadStore.getState().adjustFeedCount(1);
    // Replaces a refresh the failed attempt may have cancelled
    setRefresh((r) => ({ key: r.key + 1, silent: true }));
  };

  const handleRemindLater = async (id: number, choice: RemindLaterChoice) => {
    const name =
      announcements.find((a) => a.id === id)?.droplet?.name ?? "this droplet";
    mutations.current += 1;
    const card = scrollRef.current?.querySelector(
      `[data-announcement-id="${id}"]`,
    );
    focusAfterRemoval.current =
      (card?.nextElementSibling as HTMLElement | null) ?? "list";
    useFeedUnreadStore.getState().adjustFeedCount(-1);
    const index = announcements.findIndex((a) => a.id === id);
    const removed = announcements[index];
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    const result =
      choice === "stop"
        ? await safe(muteReminder(id))
        : await safe(snoozeReminder(id, choice));
    if (result.ok) {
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
        {
          action: { label: "Undo", onClick: () => handleUndo(id) },
          duration: 8000,
        },
      );
    } else {
      if (mounted.current) useFeedUnreadStore.getState().adjustFeedCount(1);
      // Put the card back so it stays visible if the refetch fails
      if (removed) {
        setAnnouncements((prev) =>
          prev.some((a) => a.id === id)
            ? prev
            : [...prev.slice(0, index), removed, ...prev.slice(index)],
        );
      }
      toast.error("Couldn't update this reminder");
    }
    setRefresh((r) => ({ key: r.key + 1, silent: true }));
  };

  const emptyState =
    roles.length === 0 ? (
      <EmptyState
        icon={<ListFilter className="text-muted size-6" aria-hidden="true" />}
        title="No types selected"
        message="Turn on a filter above to see its activity."
      />
    ) : tab === "unread" ? (
      <EmptyState
        icon={<CheckCheck className="text-muted size-6" aria-hidden="true" />}
        title="You're all caught up"
        message="New activity from your droplets, groups and friends shows up here."
      />
    ) : (
      <EmptyState
        icon={<Inbox className="text-muted size-6" aria-hidden="true" />}
        title="Nothing read yet"
        message="Activity you mark as read moves here."
      />
    );

  const list = (
    <div
      ref={scrollRef}
      tabIndex={-1}
      className="h-full overflow-y-auto outline-none"
    >
      {isLoading ? (
        <ul
          aria-busy="true"
          aria-label="Loading activity"
          data-testid="feed-loading"
          className={feedListClass}
        >
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex gap-3 px-5 py-3.5">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2 py-0.5">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-24" />
              </div>
            </li>
          ))}
        </ul>
      ) : announcements.length > 0 || streakCard ? (
        <ul
          aria-label={tab === "unread" ? "Unread activity" : "Read activity"}
          className={feedListClass}
        >
          {streakCard}
          {announcements.map((post) => (
            <FeedBlock
              key={post.id}
              announcement={post}
              authUser={authUser}
              onMarkRead={tab === "unread" ? handleMarkRead : undefined}
              onMarkUnread={tab === "read" ? handleMarkUnread : undefined}
              onRemindLater={tab === "unread" ? handleRemindLater : undefined}
            />
          ))}
        </ul>
      ) : (
        emptyState
      )}
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      <Tabs
        aria-label="Activity"
        value={tab}
        onValueChange={(next) => selectTab(next as Tab)}
        className="flex min-h-0 flex-1 flex-col"
        contentClassName="mt-3 min-h-0 flex-1"
        items={[
          {
            value: "unread",
            label: "Unread",
            count: unreadCount || undefined,
            content: tab === "unread" ? list : null,
          },
          {
            value: "read",
            label: "Read",
            content: tab === "read" ? list : null,
          },
        ]}
      />

      {totalPages > 1 ? (
        <nav
          aria-label="Activity pages"
          className="text-ui flex items-center justify-center gap-4 pt-3"
        >
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="text-fg hover:text-accent-text focus-visible:outline-focus disabled:hover:text-fg rounded-sm font-medium focus-visible:outline focus-visible:outline-2 disabled:opacity-40"
          >
            ‹ Prev
          </button>
          <span className="text-muted tabular-nums">
            {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="text-accent-text hover:text-accent-text-hover focus-visible:outline-focus rounded-sm font-medium focus-visible:outline focus-visible:outline-2 disabled:opacity-40"
          >
            Next ›
          </button>
        </nav>
      ) : null}
    </div>
  );
}
