"use client";

import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CreateActionsProps {
  showPlaylists: boolean;
  showVoyages: boolean;
  canCreateDroplets: boolean;
}

export function CreateActions({
  showPlaylists,
  showVoyages,
  canCreateDroplets,
}: CreateActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {showPlaylists && (
        <Button asChild variant="outline" size="sm">
          <Link href="/new/playlist">
            <PlusIcon aria-hidden="true" className="h-4 w-4" />
            New playlist
          </Link>
        </Button>
      )}
      {showVoyages && (
        <Button asChild variant="outline" size="sm">
          <Link href="/new/voyage">
            <PlusIcon aria-hidden="true" className="h-4 w-4" />
            New voyage
          </Link>
        </Button>
      )}
      {canCreateDroplets && (
        <Button asChild size="sm">
          <Link href="/new/droplet">
            <PlusIcon aria-hidden="true" className="h-4 w-4" />
            New droplet
          </Link>
        </Button>
      )}
    </div>
  );
}
