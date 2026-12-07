"use server";

import { Gallery } from "@/types";
import { fetchAPI } from "../utils";
/**
 * Returns the Gallery object with the given slug
 * @param slug the slug of the Gallery
 * @returns Gallery object
 */
export async function getGalleryBySlug(
  slug: string,
): Promise<Gallery | undefined> {
  const path = `/galleries`;
  // A fixed query: callers choose only the slug, never the fields or populate.
  const urlParams = {
    filters: {
      slug: { $eq: slug },
    },
    populate: { items: true },
    fields: ["id", "slug", "title", "subtitle"],
    pagination: { pageSize: 250, page: 1 },
  };

  const galleries = await fetchAPI<Gallery[]>(path, {
    urlParams,
    next: { revalidate: 3600 },
  });

  return galleries.length > 0 ? galleries[0] : undefined;
}
