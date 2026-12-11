"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NewDropletDialog } from "@/components/my-content/new-droplet-dialog";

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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(
    canCreateDroplets && searchParams.get("new") === "droplet",
  );

  // The empty state's "New droplet" opens this dialog through the same param
  useEffect(() => {
    if (canCreateDroplets && searchParams.get("new") === "droplet") {
      setOpen(true);
    }
  }, [canCreateDroplets, searchParams]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next || !searchParams.has("new")) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("new");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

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
        <>
          <Button
            ref={buttonRef}
            type="button"
            size="sm"
            onClick={() => setOpen(true)}
          >
            <PlusIcon aria-hidden="true" className="h-4 w-4" />
            New droplet
          </Button>
          <NewDropletDialog
            open={open}
            onOpenChange={handleOpenChange}
            returnFocusRef={buttonRef}
          />
        </>
      )}
    </div>
  );
}
