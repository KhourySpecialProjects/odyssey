import { getCachedUser } from "@/lib/requests/cached";
import { getCachedStreakFor } from "@/lib/streak-days";
import type { AuthorizedUser } from "@/types";
import { StreakCardBody } from "./streak-card-body";

/** The streak card; a failed read hides it rather than the page. */
export async function StreakCard({ email }: { email: string }) {
  const user = (await getCachedUser(email)) as AuthorizedUser | null;
  if (!user?.id) return null;
  const streak = await getCachedStreakFor(user.id, user.timeZone).catch(
    () => null,
  );
  return streak ? <StreakCardBody streak={streak} /> : null;
}
