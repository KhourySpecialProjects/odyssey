"use client";

import { useState, useEffect } from "react";
import { CheckIcon, Plus, X } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { AuthorizedUser } from "@/types";
import { searchAuthorizedUsers } from "@/lib/requests/authorized-user";
import { useUserCards } from "@/hooks/use-user-cards";
import { cn } from "@/lib/utils";

interface UserMultiSelectProps {
  selectedIds: number[];
  onChange: (value: number[]) => void;
  placeholder?: string;
}

export function UserMultiSelect({
  selectedIds,
  onChange,
}: UserMultiSelectProps) {
  const selectedUsers = useUserCards(selectedIds);

  const getUserLabel = (user: AuthorizedUser) =>
    user.firstName && user.lastName
      ? `${user.firstName} ${user.lastName}`
      : user.email ?? "Unnamed user";

  return (
    <div className="space-y-2">
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedUsers.map((user) => (
            <span
              key={user.id}
              className="border-info-border bg-info-soft text-fg inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm"
            >
              {getUserLabel(user)}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() =>
                  onChange(selectedIds.filter((id) => id !== user.id))
                }
                className="ml-0.5 h-5 w-5 rounded-full p-0 text-inherit"
                aria-label={`Remove ${getUserLabel(user)}`}
              >
                <X className="h-3 w-3" />
              </Button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Standalone picker button that opens a user search popover.
 * Intended to be placed in the header next to "Bulk Add".
 */
export function UserPickerButton({
  selectedIds,
  onChange,
  placeholder = "Add user",
}: UserMultiSelectProps) {
  const [users, setUsers] = useState<AuthorizedUser[]>([]);
  const [search, setSearch] = useState("");

  // Search on the server (a session is required) instead of loading everyone.
  useEffect(() => {
    const term = search.trim();
    if (!term) {
      setUsers([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const results = await searchAuthorizedUsers(term);
        if (!cancelled) setUsers(Array.isArray(results) ? results : []);
      } catch (error) {
        if (!cancelled) setUsers([]);
        console.error("User search failed:", error);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const getUserLabel = (user: AuthorizedUser) =>
    user.firstName && user.lastName
      ? `${user.firstName} ${user.lastName}`
      : user.email ?? "Unnamed user";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          role="combobox"
          variant="outline"
          size="sm"
          aria-label={placeholder}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="end" side="bottom">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search users..."
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>No users found.</CommandEmpty>
            <CommandGroup className="max-h-[260px] overflow-y-auto">
              {users.map((user) => {
                const isSelected = selectedIds.includes(user.id);
                return (
                  <CommandItem
                    key={user.id}
                    value={`${user.firstName ?? ""} ${user.lastName ?? ""} ${user.email}`.trim()}
                    onSelect={() => {
                      const newSelected = isSelected
                        ? selectedIds.filter((id) => id !== user.id)
                        : [...selectedIds, user.id];
                      onChange(newSelected);
                    }}
                  >
                    <div
                      className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-sky-600",
                        isSelected
                          ? "bg-sky-600 text-white"
                          : "opacity-50 [&_svg]:invisible",
                      )}
                    >
                      <CheckIcon className="h-4 w-4" />
                    </div>
                    <span>{getUserLabel(user)}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
