"use client";

import { Announcement, AuthorizedUser, Droplet } from "@/types";
import { Button } from "../ui/button";
import { giveKudos } from "@/lib/kudos";
import { ThumbsUp } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function KudosButton({
  announcement,
  droplet,
  authUser,
}: {
  announcement: Announcement;
  droplet: Droplet;
  authUser: AuthorizedUser;
}) {
  const [isPending, startTransition] = useTransition();
  const serverKudos = announcement.kudosGiven ?? [];
  const serverGiven = serverKudos.some((user) => user.id === authUser.id);
  const [kudosGiven, setKudosGiven] = useState(serverGiven);
  const [kudosCount, setKudosCount] = useState(serverKudos.length);

  // The feed keeps its announcement objects after a kudos mutation, so the
  // count is tracked locally. Resync when the prop describes different kudos.
  const propKey = `${announcement.id}:${serverKudos.map((u) => u.id).join(",")}:${authUser.id}`;
  const [seenPropKey, setSeenPropKey] = useState(propKey);
  if (propKey !== seenPropKey) {
    setSeenPropKey(propKey);
    setKudosGiven(serverGiven);
    setKudosCount(serverKudos.length);
  }

  const handleClick = () => {
    startTransition(async () => {
      const result = await giveKudos(announcement.id, droplet);
      if (result.success) {
        toast.success("Kudos given!");
        if (!kudosGiven) setKudosCount((count) => count + 1);
        setKudosGiven(true);
      } else {
        toast.error("Failed to give kudos");
      }
    });
  };

  // Figma "Activity item": a quiet "👍 Give kudos" at the row's end
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleClick}
      disabled={isPending || kudosGiven}
      aria-label={kudosGiven ? "Kudos already given" : "Give kudos"}
      className={cn(
        "text-meta text-muted hover:text-fg h-7 gap-1.5 px-2 font-normal disabled:opacity-100",
        kudosGiven && "text-accent-text",
      )}
    >
      <ThumbsUp
        aria-hidden="true"
        className={cn("size-3.5", kudosGiven && "fill-current")}
      />
      <span>{kudosGiven ? "Kudos given" : "Give kudos"}</span>
      {kudosCount > 0 && (
        <span className="text-fg font-medium tabular-nums">{kudosCount}</span>
      )}
    </Button>
  );
}
