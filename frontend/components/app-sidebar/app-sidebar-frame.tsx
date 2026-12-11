import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import { getUnreadAnnouncementCount } from "@/lib/requests/feed";
import { AppSidebarShell } from "./app-sidebar-shell";
import { FeedServerCount } from "./feed-server-count";
import { APP_SIDEBAR_COOKIE } from "./sidebar-mode";

/**
 * Puts the app sidebar beside every page for a signed-in user with an
 * account (ODY-1052). Signed-out visitors get the page as it was. The cookie
 * is read here so the sidebar renders at its remembered width, with no jump.
 */
export async function AppSidebarFrame({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user?.email) return children;

  const [userId, cookieStore] = await Promise.all([
    getAuthorizedUserId(user),
    cookies(),
  ]);
  if (!userId) return children;

  return (
    <AppSidebarShell
      userId={userId}
      defaultCollapsed={
        cookieStore.get(APP_SIDEBAR_COOKIE)?.value === "collapsed"
      }
      countSync={
        <Suspense fallback={null}>
          <UnreadCount />
        </Suspense>
      }
    >
      {children}
    </AppSidebarShell>
  );
}

async function UnreadCount() {
  const count = await getUnreadAnnouncementCount();
  return <FeedServerCount count={count ?? 0} />;
}
