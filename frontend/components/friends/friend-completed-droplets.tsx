"use client";

import { useEffect, useState } from "react";
import { AuthorizedUser, Droplet } from "@/types";
import { getCompletedDropletsForUser } from "@/lib/requests/enrollment";
import { FriendCompletedDropletsList } from "./friend-completed-droplets-list";

export function FriendCompletedDroplets({
  friend,
}: {
  friend: AuthorizedUser;
}) {
  const [completedDroplets, setCompletedDroplets] = useState<Droplet[] | null>(
    null,
  );

  useEffect(() => {
    async function fetchCompletedDroplets() {
      // null (private profile or a failed read) shows the empty state, not
      // a stuck "Loading..." or the previous friend's list.
      const completed = await getCompletedDropletsForUser(friend.id);
      setCompletedDroplets(completed ?? []);
    }

    fetchCompletedDroplets();
  }, [friend.id]);

  return (
    <div className="mt-4 text-center">
      {completedDroplets === null ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : completedDroplets.length > 0 ? (
        <div className="flex flex-col items-center">
          <FriendCompletedDropletsList droplets={completedDroplets} />
        </div>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-300">
          No completed droplets yet.
        </p>
      )}
    </div>
  );
}
