"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DateTime } from "luxon";
import { ArrowRight, Bell, Calendar, Clock, EyeOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { dueChipText } from "@/lib/reminder-progress";
import type { SnoozeChoice } from "@/lib/reminder-rules";
import type { Announcement } from "@/types";
import { FeedRow, FeedRowIcon, FeedTime } from "./feed-row";
import { FEED_COLORS } from "@/lib/feed-colors";

export type RemindLaterChoice = SnoozeChoice | "stop";

const remindChoices: { choice: RemindLaterChoice; label: string }[] = [
  { choice: "tomorrow", label: "Tomorrow" },
  { choice: "in_3_days", label: "In 3 days" },
  { choice: "next_week", label: "Next week" },
];

/** The lesson reminder (ODY-931) as a row of the activity list (ODY-1031). */
export function ReminderCard({
  announcement,
  zone,
  onMarkRead,
  onMarkUnread,
  onRemindLater,
}: {
  announcement: Announcement;
  /** The learner's IANA zone for the row's time */
  zone?: string;
  onMarkRead?: (id: number) => void;
  onMarkUnread?: (id: number) => void;
  onRemindLater?: (id: number, choice: RemindLaterChoice) => void;
}) {
  const { droplet, reminder } = announcement;

  // Computed after mount so it uses the browser's time zone, not the server's.
  const [chip, setChip] = useState<string | null>(null);
  useEffect(() => {
    const dueDate = reminder?.dueDate;
    if (!dueDate) {
      setChip(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    // Recompute at each local midnight so an open feed doesn't keep a stale chip
    const update = () => {
      const now = DateTime.local();
      setChip(dueChipText(dueDate, reminder?.dueGroupName, now));
      const nextDay = now.plus({ days: 1 }).startOf("day");
      timer = setTimeout(update, nextDay.toMillis() - now.toMillis());
    };
    update();
    return () => clearTimeout(timer);
  }, [reminder?.dueDate, reminder?.dueGroupName]);

  // Escape returns focus to the trigger; a selection leaves it to FeedClient.
  const selected = useRef(false);
  const choose = (choice: RemindLaterChoice) => {
    selected.current = true;
    onRemindLater?.(announcement.id, choice);
  };

  const progress = reminder?.progress;
  const next = reminder?.nextLesson;
  const base = `/d/${droplet?.slug}`;
  const startsAtOne = !reminder?.started && !!next;

  return (
    <FeedRow
      data-announcement-id={announcement.id}
      tone={FEED_COLORS.reminder.row}
      leading={
        <FeedRowIcon className={FEED_COLORS.reminder.icon}>
          <Bell size={16} />
        </FeedRowIcon>
      }
      meta={
        <>
          <span className="text-fg font-medium">{droplet?.name}</span>
          <span aria-hidden="true">·</span>
          <FeedTime value={announcement.firstCreated} zone={zone} />
          {chip && (
            <Badge variant="status" tone="overdue" className="ml-0.5 gap-1">
              <Calendar size={12} aria-hidden="true" />
              {chip}
            </Badge>
          )}
          {progress && (
            <span className="flex items-center gap-2 sm:ml-1">
              <span
                role="progressbar"
                aria-label="Lessons viewed"
                aria-valuenow={progress.viewed}
                aria-valuemin={0}
                aria-valuemax={progress.total}
                className="bg-muted h-1.5 w-20 overflow-hidden rounded-full"
              >
                <span
                  className="bg-accent block h-full rounded-full"
                  style={{
                    width: `${(progress.viewed / progress.total) * 100}%`,
                  }}
                />
              </span>
              <span className="whitespace-nowrap tabular-nums">
                {progress.viewed} of {progress.total} lessons
              </span>
            </span>
          )}
        </>
      }
      footer={
        <>
          <Button
            asChild
            size="sm"
            after={<ArrowRight size={16} aria-hidden="true" />}
          >
            <Link href={next ? `${base}/${next.slug}` : base}>
              {startsAtOne ? "Start lesson 1" : "Resume"}
            </Link>
          </Button>
          {onRemindLater && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  before={<Clock size={16} aria-hidden="true" />}
                >
                  Remind me later
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-48"
                onCloseAutoFocus={(e) => {
                  if (selected.current) e.preventDefault();
                  selected.current = false;
                }}
              >
                <DropdownMenuLabel className="text-muted text-xs">
                  Remind me
                </DropdownMenuLabel>
                {remindChoices.map(({ choice, label }) => (
                  <DropdownMenuItem
                    key={choice}
                    onSelect={() => choose(choice)}
                    className="text-fg cursor-pointer"
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => choose("stop")}
                  className="text-fg cursor-pointer gap-2"
                >
                  <EyeOff size={14} aria-hidden="true" />
                  Stop reminding me
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      }
      onMarkRead={onMarkRead && (() => onMarkRead(announcement.id))}
      onMarkUnread={onMarkUnread && (() => onMarkUnread(announcement.id))}
    >
      {reminder?.headline ?? announcement.content}
    </FeedRow>
  );
}
