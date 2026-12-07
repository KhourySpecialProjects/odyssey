"use client";

import { isAuthorizedUserAdmin } from "@/lib/utils";
import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RefreshGroupsButton } from "@/components/group/refresh-groups-button";
import { isContentCreator, isAuthorizedUserFaculty } from "@/lib/utils";
import { useSession } from "next-auth/react";

/** Whether the signed-in user may create groups (creator, admin or faculty). */
export function useCanCreateGroup(): boolean {
  const { data: session } = useSession();
  const roles = session?.user?.roles;
  return Boolean(
    roles &&
      (isContentCreator(roles) ||
        isAuthorizedUserAdmin(roles) ||
        isAuthorizedUserFaculty(roles)),
  );
}

/** Top-right actions of the Groups page: Refresh, and Create group if allowed. */
export function GroupsActions() {
  const router = useRouter();
  const canCreateGroup = useCanCreateGroup();

  return (
    <div className="flex items-center gap-2">
      <RefreshGroupsButton />
      {canCreateGroup && (
        <Button
          size="sm"
          after={<PlusIcon />}
          onClick={() => router.push("/g/management")}
        >
          Create group
        </Button>
      )}
    </div>
  );
}
