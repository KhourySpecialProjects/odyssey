import { getCurrentUser } from "@/lib/auth/session";
import { notFound } from "next/navigation";
import { isAuthorizedUserAdmin } from "@/lib/utils";
import { AuthorizedUser, Lesson } from "@/types";
import { DraftLayoutShell } from "@/components/draft/draft-layout-shell";
import {
  getCachedDraftDropletBySlug,
  getCachedDraftDropletOptions,
  getCachedUser,
} from "@/lib/requests/cached";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { SLIDE_BREAK_TYPE } from "@/lib/blocknote/slide-break";
import { getReviewChanges, getReviewPanel } from "@/lib/requests/reviews";
import { getAuthorNames } from "@/lib/requests/droplet-authors";
import { isReviewerFor } from "@/lib/review-roles";
import { getPickedBadges } from "@/lib/requests/droplet-badge";

type params = {
  slug: string;
};

type Props = {
  params: Promise<params>;
  children: React.ReactNode;
};

/**
 * The sidebar reads lesson blocks only to detect slide breaks (to enable the
 * presentation preview), so send the browser just those blocks rather than
 * every lesson's full BlockNote document. The query already narrows v1 blocks.
 */
function toSidebarLesson(lesson: Lesson): Lesson {
  return {
    ...lesson,
    blocksV2: Array.isArray(lesson.blocksV2)
      ? lesson.blocksV2.filter(
          (block: { type?: string }) => block.type === SLIDE_BREAK_TYPE,
        )
      : lesson.blocksV2,
  };
}

export default async function CheckPermission({ params, children }: Props) {
  const user = await getCurrentUser();
  const p = await params;
  let authorizedUser: AuthorizedUser | null = null;

  const [cachedUser, droplet, availableDroplets] = await Promise.all([
    user?.email ? getCachedUser(user.email) : Promise.resolve(null),
    getCachedDraftDropletBySlug(p.slug),
    getCachedDraftDropletOptions(),
  ]);

  if (cachedUser) {
    authorizedUser = cachedUser as AuthorizedUser;
  }

  if (!droplet || !user || !droplet.authorized_users || !user.email) {
    return notFound();
  }

  // Check if user is Admin, Content Editor, or an authorized author
  const isAdmin = isAuthorizedUserAdmin(user.roles);
  const isContentEditor = user.roles?.includes(
    AuthorizedUserRoleTitle.ContentEditor,
  );
  const isAuthor = droplet.authorized_users
    .map((author) => author.id)
    .includes(authorizedUser?.id);

  if (!isAdmin && !isContentEditor && !isAuthor) {
    return notFound();
  }

  // Only a reviewer who isn't an author, on an in-review draft, gets the panel
  const reviewing =
    droplet.status !== "published" &&
    !!droplet.inReview &&
    isReviewerFor(user.roles, true, isAuthor);
  const [panel, authors, reviewChanges] = reviewing
    ? await Promise.all([
        getReviewPanel(droplet.id),
        getAuthorNames(droplet.authorized_users.map((a) => a.id)),
        getReviewChanges(droplet.id),
      ])
    : [null, [], null];
  // Server env, so the flag never reaches the client bundle. A badge shows
  // even when the flag is off; options and the pick live on the live droplet.
  const badgeEnabled = process.env.ENABLE_BADGE_AI === "true";
  const picked = isAuthor
    ? await getPickedBadges([droplet.originalDropletId ?? droplet.id])
    : null;
  const badge = {
    enabled: badgeEnabled,
    picked: picked?.ok ? picked.data[0] ?? null : null,
  };
  const reviewerName =
    [authorizedUser?.firstName, authorizedUser?.lastName]
      .filter(Boolean)
      .join(" ") ||
    user.name ||
    null;

  // DraftLayoutShell is a Client Component: pass only what the sidebar reads
  // so the overview, datasets, relations, etc. aren't serialized to the browser.
  const shellDroplet = {
    id: droplet.id,
    name: droplet.name,
    slug: droplet.slug,
    lessons: droplet.lessons?.map(toSidebarLesson),
    status: droplet.status,
    inReview: droplet.inReview,
    focusArea: droplet.focusArea,
    learningObjectives: droplet.learningObjectives,
    isHidden: droplet.isHidden,
    type: droplet.type,
    originalDropletId: droplet.originalDropletId,
    difficulty: droplet.difficulty,
    presentationEnabled: droplet.presentationEnabled,
    reviewRound: droplet.reviewRound,
    submittedAt: droplet.submittedAt,
    // Only the fields the bar reads; no other user fields reach the browser.
    submittedBy: droplet.submittedBy
      ? {
          id: droplet.submittedBy.id,
          firstName: droplet.submittedBy.firstName,
          lastName: droplet.submittedBy.lastName,
        }
      : null,
  };

  return (
    <DraftLayoutShell
      droplet={shellDroplet}
      isAuthor={isAuthor}
      user={user}
      availableDroplets={availableDroplets}
      badge={badge}
      reviewPanel={panel?.ok ? panel.data : null}
      reviewChanges={reviewChanges}
      reviewMeta={
        reviewing
          ? { reviewerName, authorNames: authors.map((a) => a.name) }
          : undefined
      }
    >
      {children}
    </DraftLayoutShell>
  );
}
