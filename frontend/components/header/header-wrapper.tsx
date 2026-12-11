import { canReview } from "@/config/general";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthorizedUser } from "@/types";
import { getCachedUser } from "@/lib/requests/cached";
import { getReviewQueueCount } from "@/lib/requests/review-queue";
import { getStreakFor } from "@/lib/streak-days";
import type { Streak } from "@/lib/streaks";
import { Header } from "./index";

/** The learner's streak (ODY-919); a failed read hides the pill, not the header. */
async function readStreak(email: string): Promise<{
  authorizedUser: AuthorizedUser | null;
  streak: Streak | null;
}> {
  const authorizedUser = (await getCachedUser(email)) as AuthorizedUser;
  if (!authorizedUser?.id) return { authorizedUser, streak: null };
  const streak = await getStreakFor({
    id: authorizedUser.id,
    timeZone: authorizedUser.timeZone,
  }).catch(() => null);
  return { authorizedUser, streak };
}

export async function HeaderWrapper() {
  const user = await getCurrentUser();

  // The Review count (ODY-1001) is read only for staff who review; a failed
  // read hides the count, not the link.
  const [{ authorizedUser, streak }, reviewCount] = await Promise.all([
    user?.email
      ? readStreak(user.email)
      : Promise.resolve({ authorizedUser: null, streak: null }),
    user && canReview(user)
      ? getReviewQueueCount().catch(() => null)
      : Promise.resolve(null),
  ]);

  return (
    <Header
      user={user}
      authorizedUser={authorizedUser}
      streak={streak}
      reviewCount={reviewCount}
    />
  );
}
