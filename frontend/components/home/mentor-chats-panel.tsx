import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MentorChatRow } from "@/components/feed/recent-mentor-chats";
import { errorName } from "@/lib/mentor/chat-history";
import {
  listMentorChats,
  type MentorChatSummary,
} from "@/lib/requests/mentor-chats";

const RECENT = 5;

function AskBox({ askHref }: { askHref: string }) {
  return (
    <div className="bg-subtle rounded-lg border p-4">
      <h3 className="text-ink text-base font-semibold">Ask the Mentor</h3>
      <p className="text-muted mt-1 text-sm">
        The Mentor answers questions inside a lesson, with the lesson in view.
        Open one to start a chat.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-3">
        <Link href={askHref}>Open a lesson</Link>
      </Button>
    </div>
  );
}

/** The 5 newest Mentor chats plus an Ask box; the box alone when there are none or the read fails. */
export async function MentorChatsPanel({
  askHref,
}: {
  askHref: string | Promise<string>;
}) {
  // Start the chats read before waiting on askHref so the two run together.
  const read = listMentorChats().catch((error: unknown) => {
    console.error("[mentor] home chats failed:", errorName(error));
    return null;
  });
  const [href, res] = await Promise.all([askHref, read]);
  if (!res || !res.ok || res.data.length === 0) {
    return <AskBox askHref={href} />;
  }
  const chats: MentorChatSummary[] = res.data;

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="home-mentor-chats-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2
            id="home-mentor-chats-heading"
            className="text-ink text-base font-semibold"
          >
            Recent Mentor chats
          </h2>
          <Link
            href="/home/mentor-chats"
            className="text-accent-text rounded text-sm font-medium underline"
          >
            See all
          </Link>
        </div>
        <ul className="space-y-2">
          {chats.slice(0, RECENT).map((c) => (
            <MentorChatRow key={c.documentId} chat={c} />
          ))}
        </ul>
      </section>
      <AskBox askHref={href} />
    </div>
  );
}
