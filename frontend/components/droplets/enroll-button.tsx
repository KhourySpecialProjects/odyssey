"use client";

import { createEnrollment, deleteEnrollment } from "@/lib/requests/enrollment";
import { DropletEnrollmentSchema } from "@/lib/validations/enrollment";
import { Droplet, Enrollment } from "@/types";
import { IconArrowRight, IconDots, IconDownload } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, useEffect } from "react";
import { toast } from "sonner";
import { z } from "zod";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { downloadDropletMarkdown } from "@/lib/droplet-markdown";
import type { ResumeTarget } from "@/lib/droplet-resume";

interface EnrollButtonProps {
  droplet: Droplet;
  isEnrolled?: boolean;
  userId?: number;
  /** Where the main button goes; null renders nothing. */
  target: ResumeTarget | null;
}

export function EnrollButton({
  droplet,
  isEnrolled,
  userId,
  target,
}: EnrollButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Initialize PostHog once when component mounts
  useEffect(() => {
    if (typeof window !== "undefined" && !window.posthog) {
      posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
        api_host:
          process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com",
      });

      window.posthog = posthog;

      if (userId) {
        posthog.identify(userId.toString());
      }
    }
  }, [userId]);

  if (!target || !droplet.lessons || droplet.lessons.length === 0) {
    return null;
  }

  const lessonHref = `/d/${droplet.slug}/${target.lesson.slug}`;

  async function enroll() {
    if (droplet.lessons && droplet.lessons.length > 0) {
      try {
        // Track enrollment button click directly
        posthog.capture("enroll_button_clicked", {
          droplet_id: droplet.id,
          droplet_name: droplet.name,
          droplet_slug: droplet.slug,
          user_id: userId,
          page: window.location.pathname,
          timestamp: new Date().toISOString(),
        });

        startTransition(async () => {
          if (
            !droplet.authorized_users?.some((user) =>
              user.enrollments?.some(
                (enrollment: Enrollment) =>
                  enrollment.droplet?.id === droplet.id,
              ),
            )
          ) {
            const enrollment = await createEnrollment(droplet, []);
            if (enrollment && enrollment.ok) {
              // Track successful enrollment
              posthog.capture("course_enrolled", {
                droplet_id: droplet.id,
                droplet_name: droplet.name,
                droplet_slug: droplet.slug,
                user_id: userId,
                page: window.location.pathname,
                timestamp: new Date().toISOString(),
              });

              toast.success(`You are now enrolled in ${droplet.name}!`);
              if (droplet.lessons) {
                router.push(`/d/${droplet.slug}/${droplet.lessons[0].slug}`);
              }
            } else {
              toast.error("Uh oh! Something went wrong.");
            }
          }
        });
      } catch {
        toast.error("Failed to enroll in the course");
      }
    }
  }

  function unenroll() {
    if (droplet.lessons && droplet.lessons.length > 0) {
      // Track unenroll button click
      posthog.capture("unenroll_button_clicked", {
        droplet_id: droplet.id,
        droplet_name: droplet.name,
        droplet_slug: droplet.slug,
        user_id: userId,
        page: window.location.pathname,
        timestamp: new Date().toISOString(),
      });

      const values: z.infer<typeof DropletEnrollmentSchema> = {
        droplet: droplet.id,
        viewedLessons: [],
      };

      startTransition(() => {
        toast.promise(deleteEnrollment(values), {
          loading: "Unenrolling...",
          success: () => {
            // Track successful unenrollment
            posthog.capture("course_unenrolled", {
              droplet_id: droplet.id,
              droplet_name: droplet.name,
              droplet_slug: droplet.slug,
              user_id: userId,
              page: window.location.pathname,
              timestamp: new Date().toISOString(),
            });

            return `You are now unenrolled from ${droplet.name}!`;
          },
          error: (error) => (
            <div>
              <p>Uh oh! Something went wrong.</p>
              <pre>{error}</pre>
            </div>
          ),
        });
      });
    }
  }

  function trackContinue() {
    posthog.capture("continue_course_clicked", {
      droplet_id: droplet.id,
      droplet_name: droplet.name,
      droplet_slug: droplet.slug,
      user_id: userId,
      page: window.location.pathname,
      destination: lessonHref,
      timestamp: new Date().toISOString(),
    });
  }

  function downloadMarkdown() {
    downloadDropletMarkdown(droplet.slug).catch((error) => {
      console.error("Error exporting droplet:", error);
      toast.error("Failed to export Markdown. Please try again.");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {isEnrolled ? (
          <Button
            asChild
            size="lg"
            className="flex-1 sm:flex-none"
            after={<IconArrowRight />}
          >
            <Link href={lessonHref} onClick={trackContinue}>
              {target.label}
            </Link>
          </Button>
        ) : (
          <Button
            size="lg"
            className="flex-1 sm:flex-none"
            onClick={enroll}
            loading={pending}
            after={<IconArrowRight />}
          >
            {target.label}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="More actions">
              <IconDots className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="bg-surface text-fg border"
          >
            <DropdownMenuItem
              onSelect={downloadMarkdown}
              className="focus:bg-subtle focus:text-fg gap-2"
            >
              <IconDownload className="h-4 w-4" />
              Download as Markdown
            </DropdownMenuItem>
            {isEnrolled && (
              <DropdownMenuItem
                onSelect={unenroll}
                className="text-danger focus:bg-danger-soft focus:text-danger"
              >
                Unenroll
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="text-muted text-sm">{target.caption}</p>
      {isEnrolled && (
        <p className="text-fg text-sm font-medium">
          {target.completed} of {target.total} lessons
        </p>
      )}
    </div>
  );
}
