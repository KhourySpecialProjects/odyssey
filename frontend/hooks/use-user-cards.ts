"use client";

import { useEffect, useState } from "react";
import { fetchUserCards } from "@/lib/requests/authorized-user";
import type { AuthorizedUser } from "@/types";

/**
 * Resolves user ids to the picker fields (name, photo, links) through the
 * guarded `fetchUserCards` action. Ids already resolved aren't fetched again.
 */
export function useUserCards(ids: number[]): AuthorizedUser[] {
  const [cards, setCards] = useState<Map<number, AuthorizedUser>>(new Map());
  const key = ids.join(",");

  useEffect(() => {
    const missing = ids.filter((id) => !cards.has(id));
    if (missing.length === 0) return;
    let cancelled = false;
    fetchUserCards(missing)
      .then((fetched) => {
        if (cancelled || !Array.isArray(fetched)) return;
        setCards((prev) => {
          const next = new Map(prev);
          fetched.forEach((u) => next.set(u.id, u));
          return next;
        });
      })
      .catch((error) => console.error("Failed to load users:", error));
    return () => {
      cancelled = true;
    };
    // `key` stands for `ids`; `cards` only gates what is still missing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return ids
    .map((id) => cards.get(id))
    .filter((u): u is AuthorizedUser => u !== undefined);
}
