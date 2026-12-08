"use client";

import { useState, useCallback, useEffect, useId, useRef } from "react";
import { z } from "zod";
import { DropletSchema } from "@/lib/validations/droplet";
import { debounce } from "lodash";
import { useRouter } from "next/navigation";
import { updateDroplet } from "@/lib/requests/droplet";
import { useSaveTracker } from "@/components/draft/save-state-context";
import type { SaveOutcome } from "@/lib/save-state";
import { REVIEW_FROZEN_ERROR, REVIEW_FROZEN_MESSAGE } from "@/lib/review-roles";

// Every Overview editor's change still waiting out its debounce, and every
// save under way, so leaving Edit mode can wait for them (ODY-806)
const waiting = new Set<{ flush: () => unknown }>();
const saving = new Set<Promise<void>>();

/**
 * Sends every change still waiting out its debounce now, and resolves once
 * every save under way has finished, whether or not it worked
 */
export async function settleDropletUpdates(): Promise<void> {
  waiting.forEach((debounced) => debounced.flush());
  await Promise.allSettled(Array.from(saving));
}

export function useDropletUpdate(dropletId: number) {
  const [error, setError] = useState("");
  const router = useRouter();
  const tracker = useSaveTracker();
  const key = `droplet-${dropletId}-${useId()}`;
  const latestRef = useRef<Partial<z.infer<typeof DropletSchema>>>({});

  const update = async (
    data: Partial<z.infer<typeof DropletSchema>>,
  ): Promise<SaveOutcome> => {
    const response = await updateDroplet(dropletId, data);
    if (!response.error && response.data) {
      setError("");
      if (data.name) {
        router.replace(`/draft/d/${response.data.attributes.slug}`);
      }
      return "saved";
    } else {
      if (response.error === REVIEW_FROZEN_ERROR) {
        setError(REVIEW_FROZEN_MESSAGE);
      } else if (
        response.error ===
        "description must be at most 500 characters (description)"
      ) {
        setError("The description must be less than 500 characters");
      } else {
        setError(
          "A droplet with a similar title is in progress or already exists.",
        );
      }
      return response.error === REVIEW_FROZEN_ERROR ? "dropped" : "failed";
    }
  };

  const save = (data: Partial<z.infer<typeof DropletSchema>>) => {
    const done = tracker.run(key, () => update(data)).then(() => {});
    saving.add(done);
    void done.finally(() => saving.delete(done));
    return done;
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- the debounced updater keeps one identity so pending changes can be flushed; save only uses stable helpers
  const debounceUpdate = useCallback(debounce(save, 1000), []);

  // A change still waiting is sent when its editor closes
  useEffect(() => {
    waiting.add(debounceUpdate);
    tracker.setRetry(key, () => {
      debounceUpdate(latestRef.current);
      debounceUpdate.flush();
    });
    return () => {
      waiting.delete(debounceUpdate);
      debounceUpdate.flush();
    };
  }, [debounceUpdate, tracker, key]);

  const handleChange = (data: Partial<z.infer<typeof DropletSchema>>) => {
    setError("");
    latestRef.current = data;
    tracker.change(key);
    debounceUpdate(data);
  };

  return {
    error,
    handleChange,
  };
}
