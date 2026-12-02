"use client";

import { Group } from "@/types";
import Link from "next/link";
import { Button } from "../ui/button";
import { ArrowLeft } from "lucide-react";
import { DueDateTable } from "./due-date-table";

interface GroupDueDateDashboardProps {
  existingGroup: Group;
  /** Saved ISO due date per row key (see dueDateKey), read by the page */
  initialDueDates: Record<string, string | null>;
}

export function GroupDueDateDashboard({
  existingGroup,
  initialDueDates,
}: GroupDueDateDashboardProps) {
  return (
    <div className="mt-6 w-full space-y-6">
      <div className="flex justify-center">
        <Button variant="outline" before={<ArrowLeft aria-hidden />} asChild>
          <Link href={`/g/${existingGroup.slug}`}>Back to my group</Link>
        </Button>
      </div>
      <DueDateTable group={existingGroup} initialDueDates={initialDueDates} />
    </div>
  );
}
