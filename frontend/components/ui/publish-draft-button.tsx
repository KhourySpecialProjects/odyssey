"use client";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { publishDraftToOriginal } from "@/lib/requests/droplet";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Droplet } from "@/types";
import { useBadgeGate, type BadgeGateState } from "@/hooks/use-badge-gate";

export function PublishDraftButton({
  draftDroplet,
  badge,
}: {
  draftDroplet: Droplet;
  /** hasBadge: the live droplet has one; then no picker */
  badge?: BadgeGateState;
}) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const badgeGate = useBadgeGate(draftDroplet, badge);
  const router = useRouter();

  const handlePublish = async () => {
    if (!draftDroplet.originalDropletId) {
      alert("This draft is not linked to an original droplet");
      return;
    }

    setIsPublishing(true);

    try {
      const result = await publishDraftToOriginal(
        draftDroplet.id,
        draftDroplet.originalDropletId,
      );

      if (!result.ok) {
        throw new Error(result.error || "Failed to publish draft");
      }

      router.push(`/d/${result.slug}`);
    } catch (error) {
      console.error("Error publishing draft:", error);
      alert("Failed to publish draft. Please try again.");
    } finally {
      setIsPublishing(false);
    }
  };

  if (!draftDroplet.originalDropletId) {
    return null;
  }

  return (
    <>
      <Button
        disabled={isPublishing}
        onClick={() => badgeGate.run(() => setConfirmOpen(true))}
      >
        {isPublishing ? "Publishing..." : "Publish Changes"}
      </Button>
      {badgeGate.dialog}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish Draft Changes</AlertDialogTitle>
            <AlertDialogDescription>
              This will replace the published droplet with your draft changes.
              The current published version will be permanently overwritten, and
              this draft will be deleted. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPublishing}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handlePublish} disabled={isPublishing}>
              {isPublishing ? "Publishing..." : "Publish"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
