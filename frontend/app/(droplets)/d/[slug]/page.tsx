import createDOMPurifier from "isomorphic-dompurify";
import { DropletTile } from "@/components/droplets/droplet-tile";
import { EnrollButton } from "@/components/droplets/enroll-button";
import { Badge } from "@/components/ui/badge";
import { stripHtmlTags, uppercaseFirstChar } from "@/lib/utils";
import { getResumeTarget } from "@/lib/droplet-resume";
import { IconTarget, IconBook2 } from "@tabler/icons-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import {
  getCachedEnrollmentsWithLessonIds,
  getCachedDropletBySlug,
} from "@/lib/requests/cached";
import { StarRating } from "@/components/ui/rating-stars";
import { AuthorCard } from "@/components/droplets/author-block";

type Props = {
  params: Promise<params>;
};

type params = {
  slug: string;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const droplet = await getCachedDropletBySlug(p.slug);
  if (!droplet) return {};

  return {
    title: `Overview | ${droplet.name}`,
  };
}

export default async function DropletRoute({ params }: Props) {
  const p = await params;
  const user = await getCurrentUser();
  const userId = await getAuthorizedUserId(user);
  const [droplet, enrollments] = await Promise.all([
    getCachedDropletBySlug(p.slug),
    userId ? getCachedEnrollmentsWithLessonIds(userId) : [],
  ]);
  if (!droplet) return notFound();

  const currentEnrollment = enrollments.find(
    (e) => e.droplet && e.droplet.id === droplet.id,
  );
  const isEnrolled = !!currentEnrollment;
  const target = getResumeTarget(
    droplet.lessons,
    currentEnrollment?.viewedLessons?.map((lesson) => lesson.id) ?? [],
  );

  return (
    <>
      <div className="bg-surface min-h-screen pt-6">
        <div className="px-4 sm:px-10 lg:px-40">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="focus" area={droplet.focusArea}>
              {uppercaseFirstChar(droplet.focusArea)}
            </Badge>
            <Badge variant="tag">{uppercaseFirstChar(droplet.type)}</Badge>
            {droplet.difficulty && (
              <Badge variant="tag">
                {uppercaseFirstChar(droplet.difficulty)}
              </Badge>
            )}
            {droplet.tags?.map((tag) => (
              <Badge key={tag.id} variant="tag">
                {tag.name}
              </Badge>
            ))}

            {droplet.averageRating && droplet.averageRating != 0.0 ? (
              <StarRating
                value={droplet.averageRating}
                enrollmentID={""}
                average={true}
              ></StarRating>
            ) : null}
          </div>
          <h1 className="text-fg mt-4 text-3xl font-bold sm:text-[2.5rem]">
            {droplet.name}
          </h1>
          {target ? (
            <div className="mt-4">
              <EnrollButton
                droplet={droplet}
                isEnrolled={isEnrolled}
                userId={userId}
                target={target}
              />
            </div>
          ) : null}
          {droplet.description ? (
            <p className="text-muted mt-4 text-pretty md:text-lg/relaxed">
              {stripHtmlTags(droplet.description)}
            </p>
          ) : null}
        </div>

        <div className="w-full space-y-10 px-4 pt-10 pb-10 sm:px-10 lg:px-40">
          {droplet.overview ? (
            <section>
              <h2 className="text-fg text-2xl font-bold">Overview</h2>

              <div className="bg-subtle mt-4 w-full rounded-lg border p-8">
                <div
                  className="prose prose-sky prose-code:text-inherit prose-strong:text-inherit prose-headings:text-inherit max-w-none"
                  dangerouslySetInnerHTML={{
                    __html: createDOMPurifier.sanitize(droplet.overview),
                  }}
                ></div>
              </div>
            </section>
          ) : null}

          {droplet.prerequisites && droplet.prerequisites.length > 0 ? (
            <section>
              <h2 className="text-fg text-2xl font-bold">
                Recommended Background
              </h2>
              <p className="text-muted mt-1">
                Before beginning, we recommend completing the following
                Droplets:
              </p>

              <ul className="mt-4 grid grid-flow-row grid-cols-1 gap-4 sm:grid-cols-2">
                {droplet.prerequisites.map((droplet) => (
                  <DropletTile key={droplet.id} droplet={droplet} />
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h2 className="text-fg text-2xl font-bold">Learning Objectives</h2>
            <p className="text-muted mt-1">
              By completing this Droplet, you should:
            </p>

            <div className="bg-subtle mt-4 rounded-lg border">
              <ul className="flex flex-col divide-y">
                {droplet.learningObjectives.map((objective) => (
                  <li
                    key={`objective-${objective.id}`}
                    className="text-fg inline-flex items-center gap-2 px-4 py-3 leading-snug"
                  >
                    <IconTarget
                      className="mr-0.5 h-5 w-5 shrink-0"
                      stroke={1.5}
                    />
                    {objective.objective}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-fg text-2xl font-bold">What&rsquo;s Inside</h2>
            <p className="text-muted mt-1">
              This Droplet contains the following lessons:
            </p>

            {droplet.lessons && droplet.lessons.length > 0 ? (
              <div className="bg-subtle mt-4 rounded-lg border">
                <ul className="flex flex-col divide-y">
                  {droplet.lessons
                    .sort((a, b) => a.orderIndex - b.orderIndex)
                    .map((lesson) => {
                      return (
                        <li
                          key={`lesson-${lesson.id}`}
                          className="text-fg inline-flex items-center gap-2 px-4 py-3 leading-snug"
                        >
                          <IconBook2
                            className="mr-0.5 h-5 w-5 shrink-0"
                            stroke={1.5}
                          />
                          {lesson.name}
                        </li>
                      );
                    })}
                </ul>
              </div>
            ) : (
              <div className="bg-subtle text-muted mt-2 rounded-lg border p-4">
                This Droplet does not have any lessons yet. Check back soon!
              </div>
            )}
          </section>

          <section>
            <h2 className="text-fg text-2xl font-bold">About the Authors</h2>
            <p className="text-muted mt-1">
              This Droplet was written by the following individuals:
            </p>

            <ul className="bg-subtle mt-4 flex flex-col divide-y rounded-lg border">
              {droplet.authorized_users?.map((author) => (
                <li key={author.id}>
                  <AuthorCard author={author} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
