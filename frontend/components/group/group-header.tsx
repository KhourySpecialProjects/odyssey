"use client";

import { Group } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock, PencilIcon, Plus } from "lucide-react";
import Link from "next/link";

interface GroupHeaderProps {
  group: Group;
  canEdit?: boolean;
}

export function GroupHeader({ group, canEdit }: GroupHeaderProps) {
  return (
    <div className="flex items-start justify-between">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          {group.groupName}
        </h1>
        <div className="flex items-center gap-4">
          <Badge variant="outline">{group.semester}</Badge>
        </div>
      </div>
      {canEdit && (
        <div className="flex flex-col space-y-2">
          {/* Figma "+ Assign": opens Due dates with the Assign dialog (ODY-1010) */}
          <Button size="sm" before={<Plus aria-hidden />} asChild>
            <Link href={`/g/due-dates?slug=${group.slug}&assign=1`}>
              Assign
            </Link>
          </Button>
          <Link href={`/g/management?slug=${group.slug}`}>
            <Button variant="outline" size="sm" className="gap-2">
              <PencilIcon className="h-4 w-4" />
              Edit Group
            </Button>
          </Link>
          <Link href={`/g/due-dates?slug=${group.slug}`}>
            <Button variant="outline" size="sm" className="gap-2">
              <Clock className="h-4 w-4" />
              Due Dates
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
