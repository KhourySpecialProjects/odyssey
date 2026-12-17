"use client";
import { Announcement, AuthorizedUser } from "@/types";
import Link from "next/link";
import { KudosButton } from "./kudos-button";
import { ReminderCard, type RemindLaterChoice } from "./reminder-card";
import {
  BadgeCheck,
  Bell,
  Droplet,
  Handshake,
  Layers,
  Megaphone,
  MessageSquareText,
  PartyPopper,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { ProfileBlock } from "../friends/profile-block";
import { userTimeZone } from "@/lib/time-zones";
import {
  FeedName,
  FeedRow,
  FeedRowAvatar,
  FeedRowIcon,
  FeedTime,
} from "./feed-row";
import { feedColorFor } from "@/lib/feed-colors";

interface ParsedContent {
  userName?: string | null;
  entityName?: string | null;
  action?: string;
  taskName?: string;
}

// Figma's Activity icons where it has one (megaphone, layers), else today's
export const TYPE_ICONS: Record<Announcement["type"], typeof Droplet> = {
  playlist: Layers,
  droplet: Droplet,
  group: UsersRound,
  friend: Handshake,
  kudos: PartyPopper,
  system: Megaphone,
  review_feedback: MessageSquareText,
  review_published: BadgeCheck,
  reminder: Bell,
};

export function FeedBlock({
  announcement,
  authUser,
  onMarkRead,
  onMarkUnread,
  onRemindLater,
}: {
  announcement: Announcement;
  authUser: AuthorizedUser;
  onMarkRead?: (id: number) => void | Promise<void>;
  onMarkUnread?: (id: number) => void | Promise<void>;
  onRemindLater?: (id: number, choice: RemindLaterChoice) => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [playlistPopupOpen, setPlaylistPopupOpen] = useState(false);
  const [dropletPopupOpen, setDropletPopupOpen] = useState(false);
  const [groupPopupOpen, setGroupPopupOpen] = useState(false);

  // An IANA zone, so daylight saving time applies (ODY-138)
  const zone = userTimeZone(authUser.timeZone);

  function parseContent(content: string, type: string): ParsedContent {
    const cleanContent = content.replace(
      /\.\s+Click\s+to\s+give\s+kudos!$/i,
      "",
    );

    switch (type) {
      case "playlist":
      case "droplet":
      case "group": {
        let match = cleanContent.match(/(.+?)\s+has\s+been\s+updated/i);
        if (match) {
          return { entityName: match[1], action: "updated" };
        }
        match = cleanContent.match(
          /(.+?)\s+has\s+created\s+a\s+new\s+(?:playlist|droplet|group):\s+(.+)/i,
        );
        if (match) {
          return {
            userName: match[1],
            entityName: match[2],
            action: "created",
          };
        }
        return {};
      }

      case "friend": {
        const match = cleanContent.match(
          /(.+?)\s+has\s+(?:just\s+)?(?:finished|completed)\s+(.+)/i,
        );
        if (match) {
          return { userName: match[1], taskName: match[2] };
        }
        return {};
      }

      case "kudos": {
        const match = content.match(
          /(.+?)\s+has\s+given\s+you\s+kudos\s+for\s+(.+)/i,
        );
        if (match) {
          return { userName: match[1], taskName: match[2] };
        }
        return {};
      }

      default:
        return {};
    }
  }

  const parsedContent = parseContent(announcement.content, announcement.type);

  // Check if announcement has structured data with the required entities
  const hasStructuredData = () => {
    if (announcement.type === "system") return false;

    switch (announcement.type) {
      case "playlist":
        return !!announcement.playlist;
      case "droplet":
        return !!announcement.droplet;
      case "group":
        return !!announcement.group;
      case "friend":
        // Friend announcements need BOTH user AND droplet to use structured content
        return !!(announcement.authorized_user && announcement.droplet);
      case "kudos":
        return !!announcement.authorized_user;
      default:
        return false;
    }
  };

  const openProfile = () => setProfileOpen(true);

  // The sentence, with each name a button that opens its popup
  const renderStructuredContent = () => {
    switch (announcement.type) {
      case "playlist": {
        if (!announcement.playlist) return null;
        return (
          <>
            {announcement.authorized_user &&
              parsedContent.action === "created" && (
                <>
                  <FeedName onClick={openProfile}>
                    {parsedContent.userName}
                  </FeedName>{" "}
                  <span>has created a new playlist: </span>
                </>
              )}
            <FeedName onClick={() => setPlaylistPopupOpen(true)}>
              {announcement.playlist.name}
            </FeedName>
            {parsedContent.action === "updated" && (
              <span> has been updated</span>
            )}
          </>
        );
      }

      case "droplet": {
        if (!announcement.droplet) return null;
        return (
          <>
            {announcement.authorized_user &&
              parsedContent.action === "created" && (
                <>
                  <FeedName onClick={openProfile}>
                    {parsedContent.userName}
                  </FeedName>{" "}
                  <span>has created a new droplet: </span>
                </>
              )}
            <FeedName onClick={() => setDropletPopupOpen(true)}>
              {announcement.droplet.name}
            </FeedName>
            {parsedContent.action === "updated" && (
              <span> has been updated</span>
            )}
          </>
        );
      }

      case "group": {
        if (!announcement.group) return null;
        return (
          <>
            {announcement.authorized_user &&
              parsedContent.action === "created" && (
                <>
                  <FeedName onClick={openProfile}>
                    {parsedContent.userName}
                  </FeedName>{" "}
                  <span>has created a new group: </span>
                </>
              )}
            <FeedName onClick={() => setGroupPopupOpen(true)}>
              {announcement.group.groupName}
            </FeedName>
            {(!announcement.authorized_user ||
              parsedContent.action === "updated") && (
              <span> has been updated</span>
            )}
          </>
        );
      }

      case "friend": {
        // This should only render if we have both user and droplet
        if (!announcement.authorized_user || !announcement.droplet) return null;
        return (
          <>
            <FeedName onClick={openProfile}>{parsedContent.userName}</FeedName>{" "}
            <span>has just finished </span>
            <FeedName onClick={() => setDropletPopupOpen(true)}>
              {announcement.droplet.name}
            </FeedName>
          </>
        );
      }

      case "kudos": {
        if (!announcement.authorized_user) return null;
        return (
          <>
            <FeedName onClick={openProfile}>{parsedContent.userName}</FeedName>{" "}
            <span>has given you kudos for completing </span>
            {announcement.droplet ? (
              <FeedName onClick={() => setDropletPopupOpen(true)}>
                {announcement.droplet.name}
              </FeedName>
            ) : (
              <span>{parsedContent.taskName}</span>
            )}
          </>
        );
      }

      default:
        return null;
    }
  };

  if (announcement.type === "reminder" && announcement.droplet) {
    return (
      <ReminderCard
        announcement={announcement}
        zone={zone}
        onMarkRead={onMarkRead}
        onMarkUnread={onMarkUnread}
        onRemindLater={onRemindLater}
      />
    );
  }

  // A person's initials when the row is about someone, else the type's icon
  const person =
    (announcement.type === "friend" || announcement.type === "kudos") &&
    announcement.authorized_user;
  const personName = person
    ? [person.firstName, person.lastName].filter(Boolean).join(" ").trim() ||
      person.email ||
      ""
    : "";
  const Icon = TYPE_ICONS[announcement.type] ?? Megaphone;
  const colors = feedColorFor(announcement.type);

  return (
    <>
      <FeedRow
        data-announcement-id={announcement.id}
        tone={colors.row}
        leading={
          person && personName ? (
            <FeedRowAvatar id={person.id} name={personName} />
          ) : (
            <FeedRowIcon className={colors.icon}>
              <Icon size={16} />
            </FeedRowIcon>
          )
        }
        meta={<FeedTime value={announcement.firstCreated} zone={zone} />}
        actions={
          announcement.type === "friend" && announcement.droplet ? (
            <KudosButton authUser={authUser} announcement={announcement} />
          ) : undefined
        }
        onMarkRead={onMarkRead && (() => onMarkRead(announcement.id))}
        onMarkUnread={onMarkUnread && (() => onMarkUnread(announcement.id))}
      >
        {hasStructuredData() ? renderStructuredContent() : announcement.content}
        {announcement.authorized_user && announcement.type !== "system" && (
          <ProfileBlock
            user={authUser}
            otherUser={announcement.authorized_user}
            isOpen={profileOpen}
            setIsOpen={setProfileOpen}
          />
        )}
      </FeedRow>

      {/* Playlist Popup */}
      {playlistPopupOpen && announcement.playlist && (
        <div
          className="bg-opacity-20 dark:bg-opacity-40 fixed inset-0 z-50 flex items-center justify-center bg-gray-900 p-4"
          onClick={() => setPlaylistPopupOpen(false)}
        >
          <div
            className="w-96 rounded-lg border-2 border-gray-300 bg-white p-6 shadow-xl dark:border-gray-600 dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {announcement.playlist.name}
              </h2>
              <button
                onClick={() => setPlaylistPopupOpen(false)}
                aria-label="Close"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="mb-4 text-sm text-gray-700 dark:text-gray-300">
              {announcement.playlist.description || "No description available"}
            </div>
            <Link
              href={`/p/${announcement.playlist.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-md bg-green-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-800"
              onClick={() => setPlaylistPopupOpen(false)}
            >
              View Playlist
            </Link>
          </div>
        </div>
      )}

      {/* Droplet Popup */}
      {dropletPopupOpen && announcement.droplet && (
        <div
          className="bg-opacity-20 dark:bg-opacity-40 fixed inset-0 z-50 flex items-center justify-center bg-gray-900 p-4"
          onClick={() => setDropletPopupOpen(false)}
        >
          <div
            className="w-96 rounded-lg border-2 border-gray-300 bg-white p-6 shadow-xl dark:border-gray-600 dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {announcement.droplet.name}
              </h2>
              <button
                onClick={() => setDropletPopupOpen(false)}
                aria-label="Close"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="mb-4 text-sm text-gray-700 dark:text-gray-300">
              {announcement.droplet.description || "No description available"}
            </div>
            <Link
              href={`/d/${announcement.droplet.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
              onClick={() => setDropletPopupOpen(false)}
            >
              View Droplet
            </Link>
          </div>
        </div>
      )}

      {/* Group Popup */}
      {groupPopupOpen && announcement.group && (
        <div
          className="bg-opacity-20 dark:bg-opacity-40 fixed inset-0 z-50 flex items-center justify-center bg-gray-900 p-4"
          onClick={() => setGroupPopupOpen(false)}
        >
          <div
            className="w-96 rounded-lg border-2 border-gray-300 bg-white p-6 shadow-xl dark:border-gray-600 dark:bg-gray-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {announcement.group.groupName}
              </h2>
              <button
                onClick={() => setGroupPopupOpen(false)}
                aria-label="Close"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="mb-4 text-sm text-gray-700 dark:text-gray-300">
              {announcement.group.description || "No description available"}
            </div>
            <Link
              href={`/g/${announcement.group.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-accent text-on-accent hover:bg-accent-hover block w-full rounded-md px-4 py-2 text-center text-sm font-medium"
              onClick={() => setGroupPopupOpen(false)}
            >
              View Group
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
