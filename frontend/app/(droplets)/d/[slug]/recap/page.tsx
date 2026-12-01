// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Droplet } from "@/types";
import { RecapRecommendations } from "@/components/recommendations/recap-recommendations";
import { RecommendationPicksProvider } from "@/components/recommendations/recommendation-picks";
import { VoyageBanner } from "@/components/recommendations/voyage-banner";
import { getRecapPicks } from "@/lib/recommendations/recap";
import { IconTarget, IconLink } from "@tabler/icons-react";
import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StarRating } from "@/components/ui/rating-stars";
import {
  getCachedUser,
  getCachedEnrollmentsWithLessonIds,
  getCachedDropletBySlug,
} from "@/lib/requests/cached";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import { CompletedDropletBlock } from "@/components/droplets/completed-droplet-block";
import { RecapBadge } from "@/components/badges/recap-badge";
import { earnedBadge, getDropletBadge } from "@/lib/badges/earned";
import { getNotesByDroplet } from "@/lib/requests/notes";
import { getHighlightsByDroplet } from "@/lib/requests/highlights";
import { NotesContainer } from "@/components/droplets/notes-container";
import { NotesPdfButton } from "@/components/droplets/notes-pdf-button";
import { NoteSummary } from "@/components/droplets/lessons/note-taking/note-summary";
import { redirect } from "next/navigation";
import { Confetti } from "./confetti";
import { CompletionBackfill } from "@/components/droplets/completion-backfill";
import {
  enrollmentNeedsCompletionBackfill,
  hasDroplet,
} from "@/lib/enrollment-completion";

type Props = {
  params: Promise<Params>;
};

type Params = {
  slug: string;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const droplet = await getCachedDropletBySlug(p.slug);

  if (!droplet) {
    return notFound();
  }

  return {
    title: `Recap | ${droplet.name}`,
  };
}

export default async function DropletRecapRoute({ params }: Props) {
  const p = await params;
  const currentUser = await getCurrentUser();
  const [droplet, userId] = await Promise.all([
    getCachedDropletBySlug(p.slug),
    getAuthorizedUserId(currentUser),
  ]);
  if (!droplet) {
    return notFound();
  }

  if (!currentUser?.email || !userId) {
    redirect(`/d/${p.slug}`);
  }

  const [recap, authUser, enrollments, highlights, notes, dropletBadge] =
    await Promise.all([
      getRecapPicks(userId, droplet.id),
      getCachedUser(currentUser.email),
      getCachedEnrollmentsWithLessonIds(userId),
      getHighlightsByDroplet(userId, droplet.id),
      getNotesByDroplet(userId, droplet.id),
      getDropletBadge(droplet.id),
    ]);

  let enrollID: string = "";
  const filteredHighlights = highlights.filter(
    (highlight) =>
      !notes.some((lesson) => lesson.highlight?.id === highlight.id),
  );

  const enrollment = enrollments
    .filter(hasDroplet)
    .find((e) => e.droplet.id === droplet.id);

  if (enrollment) {
    enrollID = enrollment.id;
  }

  const badge = earnedBadge(enrollment, dropletBadge);
  // The first visit after finishing: the dialog, the confetti and the badge's reveal
  const celebrating =
    !!enrollment &&
    enrollment.viewedLessons.length === enrollment.droplet.lessons?.length &&
    enrollment.isFirstTime !== false;

  const allNotes = {
    dropletId: enrollment?.droplet.id || 1,
    notes: notes,
    highlights: filteredHighlights,
  };

  const pdfBytes = await NoteSummary({ filteredHighlights, notes, droplet });

  return (
    <RecommendationPicksProvider initialPicks={recap.picks}>
      {enrollment && enrollmentNeedsCompletionBackfill(enrollment) && (
        <CompletionBackfill enrollmentId={enrollment.id} />
      )}
      {enrollment && celebrating && (
        <>
          <CompletedDropletBlock
            droplet={droplet}
            enrollment={enrollment}
            authUser={authUser}
            badge={badge}
          />
          <Confetti />
        </>
      )}

      <div className="px-4 pt-6 sm:px-8 lg:px-40">
        <h1 className="text-[2.5rem] font-bold text-slate-900 dark:text-white">
          Recap
        </h1>
        {badge && (
          <div className="mt-6">
            <RecapBadge badge={badge} reveal={celebrating} />
          </div>
        )}
        {recap.next && (
          <div className="mt-6">
            <VoyageBanner recommendation={recap.next} />
          </div>
        )}
      </div>
      <div className="w-full space-y-10 px-4 pt-6 sm:px-8 lg:px-40">
        <section>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Learning Objectives
          </h2>
          <p className="mt-1 text-slate-500 dark:text-slate-300">
            Now that you have completed this Droplet, you should:
          </p>

          <div className="mt-4 rounded-lg border border-[#efeff0] bg-[#fcfcfd] dark:border-slate-500 dark:bg-slate-800">
            <ul className="flex flex-col divide-y divide-slate-200 dark:divide-slate-500">
              {droplet.learningObjectives.map((objective) => (
                <li
                  key={objective.id}
                  className="inline-flex items-center gap-2 px-4 py-3 leading-snug dark:text-slate-300"
                >
                  <IconTarget className="mr-0.5 h-5 w-5 shrink-0" />
                  {objective.objective}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {enrollID && (
          <section>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Notes
            </h2>
            <p className="mt-1 pb-2 text-slate-500 dark:text-slate-300">
              A collection of notes and highlights that you created throughout
              this droplet:
            </p>
            {(allNotes.highlights.length > 0 || allNotes.notes.length > 0) && (
              <section>
                <NotesPdfButton
                  pdfBytes={pdfBytes}
                  name={`${droplet.name.replace(/\s/g, "")}-notes`}
                  noNotes={
                    !(
                      allNotes.highlights.length > 0 ||
                      allNotes.notes.length > 0
                    )
                  }
                />
              </section>
            )}
            <NotesContainer
              allNotes={allNotes}
              dropletHighlights={filteredHighlights}
              dropletNotes={notes}
              mappedLessons={droplet.lessons || []}
            />
          </section>
        )}

        {droplet.nextSteps && droplet.nextSteps.length > 0 ? (
          <section>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Learn More
            </h2>
            <p className="text-slate-500 dark:text-slate-300">
              To further your understanding, we recommend exploring:
            </p>

            <div className="mt-4 rounded-lg border border-[#efeff0] bg-[#fcfcfd] dark:border-slate-500 dark:bg-slate-800">
              <ul className="flex flex-col divide-y divide-slate-200 dark:divide-slate-500">
                {droplet.nextSteps.map((resource) => (
                  <li key={resource.id}>
                    <Link
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-3 leading-snug transition-colors hover:text-sky-700 dark:text-slate-300"
                    >
                      <IconLink className="mr-0.5 h-5 w-5 shrink-0" />
                      {resource.label ?? resource.url}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        <RecapRecommendations bannerDropletId={recap.next?.droplet.id} />

        {/* {droplet.lessons && droplet.lessons.length > 0 ? (
          <section>
            <Button size="lg" after={<ArrowRightIcon />} asChild>
              <Link href={`/d/${droplet.slug}/${droplet.lessons[0].slug}`}>
                Begin Droplet
              </Link>
            </Button>
          </section>
        ) : null} */}

        {enrollID ? (
          <section>
            <h2 className="mb-3 text-2xl font-bold text-slate-900 dark:text-slate-300">
              Rate this Droplet!
            </h2>
            <StarRating
              value={enrollment?.rating ?? 0}
              enrollmentID={enrollID}
              average={false}
            />
          </section>
        ) : null}
      </div>
      <div className="pb-12"></div>
    </RecommendationPicksProvider>
  );
}
