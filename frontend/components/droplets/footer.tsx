"use client";
import { Button } from "@/components/ui/button";
import { Droplet, Lesson } from "@/types";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { updateViewedLessons } from "@/lib/requests/enrollment";
import {
  isLessonQuizCompleted,
  markLessonQuizCompleted,
} from "@/lib/quiz-storage";
import {
  useViewedLessonIds,
  useViewedLessonsStore,
} from "@/stores/viewed-lessons-store";
import { toast } from "sonner";
import {
  refreshStreakAfterLesson,
  StreakLessonBanner,
} from "@/components/streaks/streak-lesson-banner";

// Scoped to check-ins: other [role="status"] regions (streak banner) don't count
const QUESTION = '[data-check-in] [role="question"]';
const RESULT = '[data-check-in] [role="status"]';

type PaginationProps = {
  link: string;
  name: string;
};

export default function DropletFooter({
  droplet,
  enrollmentId,
  currentLessonId,
  completedLessonIds = [],
}: {
  droplet: Pick<Droplet, "slug" | "lessons">;
  enrollmentId?: string;
  currentLessonId?: number;
  completedLessonIds?: number[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [canProceed, setCanProceed] = useState(false);
  const markViewed = useViewedLessonsStore((s) => s.markViewed);
  const unmarkViewed = useViewedLessonsStore((s) => s.unmarkViewed);
  // Includes lessons whose save is still in flight (see viewed-lessons-store)
  const viewedLessonIds = useViewedLessonIds(enrollmentId, completedLessonIds);
  const isViewed = (lessonId: number) => viewedLessonIds.includes(lessonId);

  /**
   * Saves the current lesson as viewed. "changed" means server data changed
   * (the lesson was newly viewed, or the droplet became complete).
   */
  const saveLessonViewed = async (): Promise<
    "changed" | "unchanged" | "failed"
  > => {
    if (!enrollmentId || !currentLessonId || !droplet.lessons) {
      return "unchanged";
    }
    // Already recorded: nothing to save (missing completion data on legacy
    // enrollments is filled in by <CompletionBackfill> on the page).
    if (isViewed(currentLessonId)) return "unchanged";

    const lessonId = currentLessonId;
    // Show it as viewed in the sidebar right away; see viewed-lessons-store.
    markViewed(enrollmentId, lessonId);
    const result = await updateViewedLessons(
      enrollmentId,
      lessonId,
      droplet.lessons.map((l) => l.id),
    ).catch(() => ({ success: false as const }));

    if (!result.success) {
      unmarkViewed(enrollmentId, lessonId);
      return "failed";
    }
    return result.alreadyViewed ? "unchanged" : "changed";
  };

  // The recap page shows the droplet as completed based on this save, so
  // wait for it before going there. Throwing keeps the user on the lesson.
  const saveBeforeRecap = async () => {
    const outcome = await saveLessonViewed();
    if (outcome === "failed") {
      throw new Error("Lesson progress wasn't saved");
    }
    // The recap page has no banner, so the streak is told in a toast
    if (outcome === "changed")
      void refreshStreakAfterLesson({ announce: true });
  };

  // Lesson to lesson: navigate first and save in the background, then
  // refresh so the layout (sidebar, progress) reflects the stored progress.
  // Next.js's own refresh after a navigation interrupts a pending Server
  // Action runs when the navigation finishes, which can be before the save
  // lands, so it can't be relied on for this.
  const saveInBackground = async () => {
    const lessonId = currentLessonId;
    const outcome = await saveLessonViewed();
    if (outcome === "changed") {
      router.refresh();
      // The next lesson's banner is off screen, so the streak is told in a toast
      void refreshStreakAfterLesson({ announce: true });
    }
    if (outcome === "failed") {
      // Usually shown after moving on, so name the lesson it's about
      const lessonName = droplet.lessons?.find((l) => l.id === lessonId)?.name;
      toast.error(
        lessonName
          ? `Failed to save progress for ${lessonName}`
          : "Failed to save lesson progress",
      );
    }
  };

  /**
   * The gated Next sends the learner to the first check-in still waiting for
   * an answer instead of moving on. Focus goes to the section (it's
   * programmatically focusable) so keyboard and screen reader users land there.
   */
  const goToCheckIn = () => {
    const checkIns = Array.from(
      document.querySelectorAll<HTMLElement>("[data-check-in]"),
    );
    const target =
      checkIns.find(
        (el) =>
          el.querySelectorAll(QUESTION).length !==
          el.querySelectorAll(RESULT).length,
      ) ?? checkIns[0];
    if (!target) return;
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "center",
    });
    target.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (currentLessonId && isLessonQuizCompleted(currentLessonId)) {
      setCanProceed(true);
      return;
    }

    // Once unlocked, hiding a result badge (View Answer) must not re-lock
    let unlocked = false;
    const checkQuizAnswers = () => {
      if (
        unlocked ||
        (currentLessonId && isLessonQuizCompleted(currentLessonId))
      ) {
        unlocked = true;
        setCanProceed(true);
        return;
      }
      const questions = document.querySelectorAll(QUESTION);
      if (!questions || questions.length === 0) {
        setCanProceed(true);
        return;
      }
      const completedQuizQuestions = document.querySelectorAll(RESULT);
      if (questions.length !== completedQuizQuestions.length) {
        setCanProceed(false);
        return;
      }

      const allAnsweredCorrectly = Array.from(completedQuizQuestions).every(
        (question) => {
          const resultBadge = question.textContent;
          return resultBadge?.toLowerCase().includes("right");
        },
      );

      if (allAnsweredCorrectly) {
        unlocked = true;
        if (currentLessonId) markLessonQuizCompleted(currentLessonId);
      }

      setCanProceed(allAnsweredCorrectly);
    };

    checkQuizAnswers();
    const observer = new MutationObserver(checkQuizAnswers);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "id"],
    });

    return () => observer.disconnect();
  }, [currentLessonId]);

  if (!droplet.lessons || droplet.lessons.length === 0) return null;

  let previous: PaginationProps | null = null;
  let next: PaginationProps | null = null;

  const pathSegments = pathname.split("/");
  const isOnLesson = pathSegments.length > 3;

  if (isOnLesson) {
    const lessonSlug = pathname.split("/").at(-1);
    if (!lessonSlug) return null;
    const lessonSlugs = droplet.lessons.map((l: Lesson) => l.slug);
    const currentLessonSlugIndex = lessonSlugs.indexOf(lessonSlug);

    if (currentLessonSlugIndex === 0) {
      previous = {
        link: `/d/${droplet.slug}`,
        name: "Overview",
      };
    } else {
      const prevLesson = droplet.lessons[currentLessonSlugIndex - 1];
      previous = {
        link: `/d/${droplet.slug}/${prevLesson.slug}`,
        name: prevLesson.name,
      };
    }

    if (currentLessonSlugIndex === droplet.lessons.length - 1) {
      next = {
        link: `/d/${droplet.slug}/recap`,
        name: "Recap",
      };
    } else {
      const nextLesson = droplet.lessons[currentLessonSlugIndex + 1];
      next = {
        link: `/d/${droplet.slug}/${nextLesson.slug}`,
        name: nextLesson.name,
      };
    }
  } else {
    const nextLesson = droplet.lessons[0];
    next = {
      link: `/d/${droplet.slug}/${nextLesson.slug}`,
      name: nextLesson.name,
    };
  }

  const nextIsRecap = next?.link.endsWith("/recap") ?? false;

  const isCompleted =
    currentLessonId !== undefined && isViewed(currentLessonId);

  return (
    <div className="flex w-full flex-col justify-start">
      <div className="mt-2 flex w-full flex-row items-center justify-between gap-2 pb-12">
        {previous ? (
          <PaginationButton link={previous.link}>
            <IconArrowLeft />
            Previous
          </PaginationButton>
        ) : (
          <div className="flex-1"></div>
        )}

        {next ? (
          canProceed ? (
            <PaginationButton
              link={next.link}
              brand
              onClick={nextIsRecap ? saveBeforeRecap : saveInBackground}
              awaitOnClick={nextIsRecap}
              label={nextIsRecap ? undefined : `Next: ${next.name}`}
            >
              {nextIsRecap ? (
                <span>Finish droplet</span>
              ) : (
                <>
                  <span className="shrink-0">Next</span>
                  <span className="max-w-[12rem] truncate">: {next.name}</span>
                </>
              )}
              <IconArrowRight />
            </PaginationButton>
          ) : (
            <Button onClick={goToCheckIn}>Answer the check-in ↓</Button>
          )
        ) : (
          <div className="flex-1"></div>
        )}
      </div>
      {isOnLesson && enrollmentId && (
        <StreakLessonBanner lessonCompleted={isCompleted} />
      )}
    </div>
  );
}

const PaginationButton = ({
  link,
  children,
  brand = false,
  onClick,
  awaitOnClick = false,
  label,
}: {
  link: string;
  children: React.ReactNode;
  brand?: boolean;
  onClick?: () => Promise<void>;
  awaitOnClick?: boolean;
  /** Full accessible name and tooltip, for a label that gets truncated */
  label?: string;
}) => {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  const handleClick = async () => {
    if (onClick && awaitOnClick) {
      // "Saving..." while the save runs. It stays on until the next page
      // replaces this one.
      setIsSaving(true);
      try {
        await onClick();
      } catch (error) {
        // Stay on the lesson with the button usable so the user can retry
        console.error("Failed to save lesson progress:", error);
        toast.error("Failed to save lesson progress");
        setIsSaving(false);
        return;
      }
    } else if (onClick) {
      // Navigate right away; the save finishes in the background and onClick
      // handles its own result (see saveInBackground).
      onClick().catch((error) =>
        console.error("Failed to save lesson progress:", error),
      );
    }
    router.push(link);
  };

  return (
    <Button
      variant={brand ? "brand" : "outline"}
      onClick={handleClick}
      disabled={isSaving}
      title={label}
      aria-label={isSaving ? undefined : label}
    >
      {isSaving ? "Saving..." : children}
    </Button>
  );
};
