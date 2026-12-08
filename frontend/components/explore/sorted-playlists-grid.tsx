"use client";

import { DueDate, Playlist } from "@/types";
import { PlaylistContentCard } from "./playlist-content-card";
import { useSearch } from "@/contexts/SearchContext";
import { useMemo } from "react";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { useSortKey } from "@/hooks/use-sort-key";
import { useUrlPage } from "@/hooks/use-url-page";
import { sortPlaylists } from "@/lib/playlist-sort";
import { IconLayoutList } from "@tabler/icons-react";
import { ResultCount } from "@/components/explore/result-count";
import { NoResults } from "@/components/explore/no-results";

const ITEMS_PER_PAGE = 9;

export function SortedPlaylistsGrid({
  playlistsWithCompletion,
  sortKey,
  dueDates,
  currentUserId,
  completedLessonIds,
  emblemUrls,
}: {
  playlistsWithCompletion: Playlist[];
  sortKey?: string;
  dueDates?: DueDate[];
  currentUserId?: number;
  completedLessonIds?: number[];
  emblemUrls?: Record<number, string>;
}) {
  const { searchQuery } = useSearch();
  const [page, setPage] = useUrlPage();
  const activeSortKey = useSortKey(sortKey);

  const filteredPlaylists = useMemo(() => {
    return sortPlaylists(playlistsWithCompletion, activeSortKey).filter(
      (playlist) =>
        playlist.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [playlistsWithCompletion, activeSortKey, searchQuery]);

  const totalPages = Math.ceil(filteredPlaylists.length / ITEMS_PER_PAGE);
  // A stale or hand-edited ?page= past the end shows the last page
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedPlaylists = filteredPlaylists.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE,
  );

  if (filteredPlaylists.length === 0) {
    return (
      <>
        <ResultCount count={0} type="playlists" />
        <NoResults
          icon={<IconLayoutList className="text-muted h-7 w-7" stroke={1.5} />}
          title="No playlists found"
          message="There are no playlists that match your search."
        />
      </>
    );
  }

  return (
    <section>
      <ResultCount count={filteredPlaylists.length} type="playlists" />
      <ul className="mt-4 grid grid-flow-row auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {paginatedPlaylists.map((playlist) => (
          <PlaylistContentCard
            key={playlist.id}
            playlist={playlist}
            completedLessonIds={completedLessonIds}
            emblemUrls={emblemUrls}
            dueDate={
              dueDates?.find((dueDate) => dueDate.playlist?.id === playlist.id)
                ?.dueDate || ""
            }
            isArchived={playlist.isArchived ?? false}
            isCreator={
              currentUserId
                ? playlist.authorized_users?.some(
                    (user) => user.id === currentUserId,
                  ) ?? false
                : false
            }
          />
        ))}
      </ul>
      <AdminPagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setPage}
        variant="standalone"
      />
    </section>
  );
}
