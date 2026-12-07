"use server";

import { Dataset } from "@/types";
import { flattenAttributes, STRAPI_RESPONSE_FORMAT_HEADER } from "../utils";
import { fetchAllPages } from "../strapi-pagination";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "../cache-tags";
import { datasetSchema, DatasetInput } from "../validations/dataset";
import { z } from "zod";
import { requireRole } from "../auth/require-role";
import { withAuth } from "../auth/guards";
import { checkDropletRead } from "../auth/droplet-read";
import {
  checkDatasetWrite,
  checkDropletContentWrite,
} from "../auth/review-freeze";
import {
  resolveDocumentId,
  strapiEntryUrl,
  StrapiEntryNotFoundError,
} from "../strapi-document-id";

const STRAPI_API_URL = process.env.NEXT_PUBLIC_STRAPI_API_URL;
const STRAPI_ACCESS_TOKEN = process.env.STRAPI_ACCESS_TOKEN;

/**
 * Gets all datasets for a given droplet.
 * @param dropletId The numeric ID of the droplet.
 * @returns Array of Dataset objects, from every page (ODY-720).
 */
export async function getDatasetsByDropletId(
  dropletId: number,
): Promise<Dataset[]> {
  // Datasets of a draft droplet are visible only to its authors and reviewers.
  const gate = await requireRole([]);
  if (!gate.ok) return [];
  const read = await checkDropletRead(gate.user, dropletId);
  if (!read.ok) return [];
  return fetchAllPages<Dataset>(
    "/datasets",
    {
      urlParams: {
        filters: {
          droplet: {
            id: { $eq: dropletId },
          },
        },
        populate: {},
        sort: ["createdAt:asc"],
      },
      next: { tags: [CACHE_TAGS.datasets], revalidate: 900 },
    },
    // Rows carry column name and type lists; 100 keeps a page well under 2 MB.
    100,
  );
}

/**
 * Creates a new dataset record in Strapi.
 * @param data Dataset metadata conforming to the datasetSchema.
 * @returns The created Dataset.
 */
export async function createDataset(
  data: DatasetInput,
): Promise<{ ok: boolean; error: string | null; data: Dataset | null }> {
  return withAuth([], async (user) => {
    try {
      const validated = datasetSchema.parse(data);

      const check = await checkDropletContentWrite(user, validated.droplet);
      if (!check.ok) return { ok: false, error: check.error, data: null };

      // Strapi v5 relation writes take a documentId, not the numeric id.
      const droplet = await resolveDocumentId("droplets", validated.droplet);

      const response = await fetch(`${STRAPI_API_URL}/api/datasets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
          ...STRAPI_RESPONSE_FORMAT_HEADER,
        },
        body: JSON.stringify({ data: { ...validated, droplet } }),
      });

      const responseData = await response.json();

      if (!response.ok || responseData.error) {
        const errorMessage =
          responseData.error?.message ?? "Failed to create dataset";
        return { ok: false, error: errorMessage, data: null };
      }

      revalidateTag(CACHE_TAGS.datasets);
      revalidateTag(CACHE_TAGS.droplets);

      return {
        ok: true,
        error: null,
        data: flattenAttributes(responseData.data) as Dataset,
      };
    } catch (err) {
      if (err instanceof z.ZodError) {
        return {
          ok: false,
          error: err.issues[0]?.message ?? "Validation failed",
          data: null,
        };
      }
      if (err instanceof StrapiEntryNotFoundError) {
        // Same outcome as Strapi rejecting a non-existent droplet relation.
        return { ok: false, error: "Failed to create dataset", data: null };
      }
      console.error(err);
      return {
        ok: false,
        error: "Database Error: Failed to create dataset.",
        data: null,
      };
    }
  });
}

/**
 * Deletes a dataset record from Strapi.
 * @param datasetId The numeric ID of the dataset to delete.
 */
export async function deleteDataset(
  datasetId: number,
): Promise<{ ok: boolean; error: string | null }> {
  const gate = await requireRole([]);
  if (!gate.ok) return { ok: false, error: gate.error };
  const check = await checkDatasetWrite(gate.user, datasetId);
  if (!check.ok) return { ok: false, error: check.error };

  try {
    const response = await fetch(await strapiEntryUrl("datasets", datasetId), {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${STRAPI_ACCESS_TOKEN}`,
        ...STRAPI_RESPONSE_FORMAT_HEADER,
      },
    });

    if (!response.ok) {
      return { ok: false, error: "Failed to delete dataset." };
    }

    revalidateTag(CACHE_TAGS.datasets);
    revalidateTag(CACHE_TAGS.droplets);

    return { ok: true, error: null };
  } catch (err) {
    if (err instanceof StrapiEntryNotFoundError) {
      // Same as the 404 Strapi used to return for a missing dataset.
      return { ok: false, error: "Failed to delete dataset." };
    }
    console.error(err);
    return {
      ok: false,
      error: "Database Error: Failed to delete dataset.",
    };
  }
}
