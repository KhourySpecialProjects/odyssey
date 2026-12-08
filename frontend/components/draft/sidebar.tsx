"use client";

import { hasLessonEditor } from "@/lib/lesson-editor-registry";
import UnauthorizedRoute from "@/app/(general)/unauthorized/page";
import { cn, getPath } from "@/lib/utils";
import { ContentActionButton } from "@/components/draft/metadata/content-action-button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  SLIDE_BREAK_MARKER,
  SLIDE_BREAK_TYPE,
} from "@/lib/blocknote/slide-break";
import { autoFormatSlides } from "@/lib/actions/auto-format-slides";
import { Droplet, Lesson, User } from "@/types";
import {
  IconArrowLeft,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLoader2,
  IconPresentation,
  IconSearch,
  IconLayoutRows,
  IconHelp,
  IconListCheck,
} from "@tabler/icons-react";
import { toast } from "sonner";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, {
  useLayoutEffect,
  useState,
  useEffect,
  useRef,
  useMemo,
} from "react";
import { AddLesson } from "@/components/draft/add-lesson";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  OpenCommentsBadge,
  SortableLesson,
} from "@/components/draft/sortable-lesson";
import {
  useSharedReviewComments,
  useSharedSentFeedback,
} from "@/components/draft/review/review-comments-context";
import { ScoreWithAiButton } from "@/components/draft/review/score-with-ai-button";
import { isResolved } from "@/lib/review-comments";
import { useLessonOrder } from "./metadata/hooks/useLessonOrder";
import { Button } from "../ui/button";
import { DropletBadge } from "@/components/badges/droplet-badge";
import { badgeTitle } from "@/lib/badges/ribbon";
import { useBadgeGate } from "@/hooks/use-badge-gate";
import type { BadgeInfo } from "@/types/droplet-badge";
import { createDropletAnnouncement } from "@/lib/requests/feed";
import { togglePresentationEnabled } from "@/lib/requests/droplet";
import { revalidateLesson } from "@/lib/requests/lesson";
import { isFrozenFor, isReviewerFor } from "@/lib/review-roles";
import { canScan } from "@/lib/overview-scan/access";

export function Sidebar({
  user,
  isAuthor,
  droplet,
  availableDroplets,
  expanded,
  setExpanded,
  onRestartTour,
  hideReviewActions = false,
  lessonDots,
  badge,
}: {
  user: User;
  /** The caller is an author of this droplet (any role). */
  isAuthor: boolean;
  droplet: Pick<
    Droplet,
    | "id"
    | "name"
    | "slug"
    | "lessons"
    | "status"
    | "inReview"
    | "focusArea"
    | "learningObjectives"
    | "isHidden"
    | "type"
    | "originalDropletId"
    | "difficulty"
    | "presentationEnabled"
  >;
  availableDroplets: Pick<Droplet, "id" | "name" | "slug" | "lessons">[];
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  onRestartTour: () => void;
  /** The Scorecard panel has Approve & publish and Request changes, so only Preview stays here.
   *  It also has its own Pre-publish checks link, so the sidebar's link hides too. */
  hideReviewActions?: boolean;
  /** Lowest score per lesson, for the dot beside its title */
  lessonDots?: Record<number, "ok" | "needs_work">;
  /** The badge feature: off, or on with the live droplet's picked badge (if any) */
  badge?: BadgeInfo;
}) {
  const router = useRouter();
  const badgeGate = useBadgeGate(
    droplet,
    badge && { enabled: badge.enabled, hasBadge: !!badge.picked },
    () => router.refresh(),
  );
  const [headerHeight, setHeaderHeight] = useState(69);
  const sidebarRef = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const scanHref = `/draft/d/${droplet.slug}/scan`;
  const onScanPage = pathname === scanHref;

  const {
    dropletLessons,
    handleLessonReorder,
    updateDropletLessons,
    isProcessing,
  } = useLessonOrder(droplet);

  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAutoFormatting, setIsAutoFormatting] = useState(false);
  const MAX_AUTO_FORMATS = 10;
  const [autoFormatCount, setAutoFormatCount] = useState(() => {
    if (typeof window === "undefined") return 0;
    return (
      parseInt(
        localStorage.getItem(`auto-format-count-${droplet.id}`) || "0",
        10,
      ) || 0
    );
  });
  const hasAutoFormatted = autoFormatCount >= MAX_AUTO_FORMATS;
  const [showAutoFormatConfirm, setShowAutoFormatConfirm] = useState(false);
  const [presentationEnabled, setPresentationEnabled] = useState(
    () => droplet.presentationEnabled ?? false,
  );
  const [isTogglingPresentation, setIsTogglingPresentation] = useState(false);
  const lessons = (dropletLessons || [])
    .slice()
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const hasSlideBreaks = useMemo(
    () =>
      lessons.some((lesson) => {
        if (lesson.blocksVersion === "v2" && lesson.blocksV2) {
          return lesson.blocksV2.some(
            (b: { type?: string }) => b.type === SLIDE_BREAK_TYPE,
          );
        }
        return lesson.blocks?.some(
          (b) =>
            b.__component === "droplets.generic" &&
            b.content === SLIDE_BREAK_MARKER,
        );
      }),
    [lessons],
  );

  useLayoutEffect(() => {
    const updateHeaderHeight = () => {
      const header = document.querySelector<HTMLElement>(".sticky.top-0.z-50");
      if (header) setHeaderHeight(header.getBoundingClientRect().height);
    };

    const handleResize = () => {
      // Auto-collapse sidebar on mobile screens
      if (window.innerWidth < 1280) {
        setExpanded(false);
      }
      updateHeaderHeight();
    };

    updateHeaderHeight();
    handleResize();

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only setup: collapses the sidebar at mount and on resize; setExpanded is a state setter from the parent
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const updateBottom = () => {
      if (!sidebarRef.current) return;
      // The review panel has its own <footer>, so target the site footer by id.
      const footer = document.getElementById("site-footer");
      if (!footer) return;
      const bottom = Math.max(
        0,
        window.innerHeight - footer.getBoundingClientRect().top,
      );
      sidebarRef.current.style.bottom = `${bottom}px`;
    };
    updateBottom();
    window.addEventListener("scroll", updateBottom, { passive: true });
    window.addEventListener("resize", updateBottom);
    // Content can grow without a scroll, e.g. the editor loads client-side.
    const observer = new ResizeObserver(updateBottom);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("scroll", updateBottom);
      window.removeEventListener("resize", updateBottom);
      observer.disconnect();
    };
  }, [mounted]);

  const handleDropletPost = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await createDropletAnnouncement(droplet.id);
      router.push(`/my-content`);
    } catch (error) {
      console.error("Failed to make playlist announcement: ", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setIsOpen(false);
    } else {
      setIsOpen(true);
    }
  };

  const handleAutoFormat = async () => {
    setIsAutoFormatting(true);
    try {
      // Request current editor blocks via custom event
      const blocks = await new Promise<Record<string, unknown>[]>((resolve) => {
        let settled = false;
        const timeoutId = setTimeout(() => {
          if (settled) return;
          settled = true;
          window.removeEventListener("auto-format-blocks-response", handler);
          resolve([]);
        }, 2000);
        const handler = (e: Event) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          window.removeEventListener("auto-format-blocks-response", handler);
          resolve((e as CustomEvent).detail.blocks ?? []);
        };
        window.addEventListener("auto-format-blocks-response", handler);
        window.dispatchEvent(new CustomEvent("auto-format-blocks-request"));
      });

      const allBlocks: {
        index: number;
        type: string;
        textPreview: string;
        hasImage: boolean;
        imageUrl?: string;
      }[] = [];

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const content = b.content as { text?: string }[] | undefined;
        const props = b.props as { url?: string } | undefined;
        const textContent =
          content
            ?.map((c) => c.text ?? "")
            .join("")
            .slice(0, 100) ?? "";

        allBlocks.push({
          index: i,
          type: (b.type as string) ?? "unknown",
          textPreview: textContent,
          hasImage: b.type === "image",
          imageUrl: props?.url,
        });
      }

      if (allBlocks.length === 0) {
        toast.error("No content found in the editor");
        return;
      }

      const result = await autoFormatSlides(allBlocks);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      window.dispatchEvent(
        new CustomEvent("auto-format-slides", {
          detail: { operations: result.operations },
        }),
      );

      const newCount = autoFormatCount + 1;
      setAutoFormatCount(newCount);
      localStorage.setItem(`auto-format-count-${droplet.id}`, String(newCount));
      toast.success(
        `Auto-formatted: ${result.operations.filter((o) => o.type === "insert-slide-break").length} slide breaks inserted`,
      );
    } catch (err) {
      console.error("Auto-format error:", err);
      toast.error("Failed to auto-format slides");
    } finally {
      setIsAutoFormatting(false);
    }
  };

  const handleTogglePresentation = async () => {
    const newValue = !presentationEnabled;
    setIsTogglingPresentation(true);
    setPresentationEnabled(newValue);
    try {
      const result = await togglePresentationEnabled(droplet.id, newValue);
      if (!result.ok) {
        setPresentationEnabled(!newValue);
        toast.error("Failed to update presentation setting");
      } else {
        toast.success(
          newValue
            ? "Presentation enabled for viewers"
            : "Presentation disabled for viewers",
        );
      }
    } catch {
      setPresentationEnabled(!newValue);
      toast.error("Failed to update presentation setting");
    } finally {
      setIsTogglingPresentation(false);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      const oldIndex = lessons.findIndex((item) => item.id === active.id);
      const newIndex = lessons.findIndex((item) => item.id === over?.id);
      const newLessons = arrayMove(lessons, oldIndex, newIndex).map((l, i) => ({
        ...l,
        orderIndex: i,
      }));
      handleLessonReorder(newLessons);
    }
  };

  const addLessonCallback = (newLesson: Lesson) => {
    updateDropletLessons([
      ...dropletLessons,
      {
        ...newLesson,
        orderIndex: dropletLessons.length,
      },
    ]);
  };

  const addLessonsCallback = (newLessons: Lesson[]) => {
    updateDropletLessons([
      ...dropletLessons,
      ...newLessons.map((lesson, i) => ({
        ...lesson,
        orderIndex: dropletLessons.length + i,
      })),
    ]);
  };

  const previewHref =
    pathname.startsWith(`/draft/d/${droplet.slug}/`) && !onScanPage
      ? `/d/${droplet.slug}/${pathname.replace(`/draft/d/${droplet.slug}/`, "").split("/")[0]}`
      : `/d/${droplet.slug}`;

  // Preview must show what was just typed: wait for the editor's pending
  // autosave (it skips cache revalidation), revalidate, then navigate (ODY-471).
  const handlePreviewClick = async (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    // With no lesson editor mounted (Overview, scan) nobody answers the
    // flush, so skip the wait; the timeout is only a safety net.
    if (hasLessonEditor()) {
      await new Promise<void>((resolve) => {
        const done = () => {
          window.removeEventListener("flush-save-complete", done);
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(done, 5000);
        window.addEventListener("flush-save-complete", done);
        window.dispatchEvent(new CustomEvent("flush-save-request"));
      });
    }
    await revalidateLesson().catch(() => {});
    router.push(href);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // A reviewer sees their open comments per lesson and on the Overview, and
  // an author the open ones of the feedback sent to them (ODY-807)
  const reviewComments = useSharedReviewComments();
  const sentFeedback = useSharedSentFeedback();
  const counted = reviewComments?.comments ?? sentFeedback?.comments;
  const openComments = useMemo(() => {
    const lessons = new Map<number, number>();
    let overview = 0;
    for (const comment of counted ?? []) {
      if (isResolved(comment)) continue;
      if (comment.field !== "blocks") overview++;
      else if (comment.lesson?.id) {
        lessons.set(
          comment.lesson.id,
          (lessons.get(comment.lesson.id) ?? 0) + 1,
        );
      }
    }
    return { lessons, overview };
  }, [counted]);

  if (!mounted) return null;

  if (!user) return <UnauthorizedRoute />;

  const isDraft = droplet.status !== "published";
  // In review, reviewers decide in the review bar (ReviewDecision); authors can withdraw. Outside review, Admin and Faculty
  // authors publish directly, and other authors submit.
  const canPublish =
    isDraft && !droplet.inReview && isReviewerFor(user.roles, false, isAuthor);
  const canReview =
    isDraft && !!droplet.inReview && isReviewerFor(user.roles, true, isAuthor);
  const canWithdrawReview = isDraft && !!droplet.inReview && isAuthor;

  const canRequestReview =
    isDraft && !droplet.inReview && isAuthor && !canPublish;
  const isFrozen =
    isDraft && isFrozenFor(user.roles, droplet.inReview, isAuthor);

  // Authors delete their own unpublished draft; frozen while in review, and the
  // button is hidden for everyone else
  const canDeleteDraft = isDraft && isAuthor && !isFrozen;

  const actionButtons: Pick<
    Parameters<typeof ContentActionButton>[0],
    "actionType" | "buttonText"
  >[] = [];
  // An edit draft overwrites its live droplet when published
  const publishLabel = droplet.originalDropletId
    ? "Publish changes"
    : "Publish";
  if (canPublish) {
    actionButtons.push(
      droplet.originalDropletId
        ? { actionType: "publishDraft", buttonText: publishLabel }
        : { actionType: "publish", buttonText: publishLabel },
    );
  }
  if (canWithdrawReview) {
    actionButtons.push({
      actionType: "withdrawReview",
      buttonText: "Withdraw from review",
    });
  }
  if (canRequestReview) {
    actionButtons.push({
      actionType: "requestReview",
      buttonText: sentFeedback?.review
        ? "Resubmit for review"
        : "Submit for review",
    });
  }

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 bg-slate-900/50 transition-opacity xl:hidden dark:bg-slate-900/80",
          expanded ? "z-30 opacity-100" : "-z-10 opacity-0",
        )}
        onClick={() => setExpanded(false)}
      />

      <div className="z-20 inline-flex w-full items-center gap-2 border-b border-b-slate-200 px-3 py-2 text-sm xl:hidden">
        <button
          aria-controls="sidebar"
          type="button"
          className="z-20 inline-flex items-center rounded-lg p-2 text-sm text-slate-500 hover:bg-slate-100 focus:ring-2 focus:ring-slate-200 focus:outline-none xl:hidden dark:text-slate-400 dark:hover:bg-slate-700 dark:focus:ring-slate-600"
          onClick={() => setExpanded(true)}
        >
          <span className="sr-only">Open sidebar</span>
          <IconLayoutSidebarLeftExpand
            className="h-5 w-5 dark:text-white"
            data-testid="sidebar-overlay"
          />
        </button>
        <Link
          href={getPath("droplet", droplet.slug)}
          className="z-20 text-base font-bold"
        >
          {droplet.name}
        </Link>
      </div>
      {!expanded && (
        <button
          aria-controls="sidebar"
          type="button"
          className="fixed top-[120px] left-3 z-40 hidden items-center rounded-lg bg-white p-2 text-slate-800 shadow-md transition-all hover:bg-slate-100 focus:ring-2 focus:ring-slate-200 focus:outline-none xl:inline-flex dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:focus:ring-slate-600"
          onClick={() => setExpanded(true)}
        >
          <IconLayoutSidebarLeftExpand className="h-5 w-5 dark:text-white" />
        </button>
      )}
      <aside
        id="sidebar"
        className={cn(
          "fixed left-0 z-40 w-64 transition-transform",
          expanded ? "translate-x-0" : "-translate-x-full",
        )}
        style={{ top: headerHeight, bottom: 0 }}
        aria-label="Sidebar"
        ref={sidebarRef}
      >
        <div className="flex h-full flex-col overflow-y-auto border-r border-[#D0D5DD] bg-[#FCFCFD] py-4 xl:justify-between xl:pb-0 dark:border-slate-700 dark:bg-slate-900">
          <div className="px-3">
            <div className="flex flex-row items-center justify-between pb-2">
              <button
                type="button"
                id="tour-back-btn"
                data-testid="home"
                onClick={() =>
                  droplet.status !== "draft"
                    ? setIsOpen(true)
                    : router.push(`/my-content`)
                }
                className="flex flex-1 items-center p-2"
              >
                <span id="tour-back-btn-icon" className="flex items-center">
                  <IconArrowLeft className="h-5 w-5 flex-shrink-0" />
                </span>
              </button>
              {!isFrozen && (
                <div id="tour-auto-format">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        {hasAutoFormatted ? (
                          <button
                            aria-disabled="true"
                            onClick={(e) => e.preventDefault()}
                            className="cursor-not-allowed p-2 text-slate-400 dark:text-slate-600"
                          >
                            <IconLayoutRows className="h-5 w-5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => setShowAutoFormatConfirm(true)}
                            disabled={isAutoFormatting}
                            className="p-2 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:text-slate-300"
                          >
                            {isAutoFormatting ? (
                              <IconLoader2 className="h-5 w-5 animate-spin" />
                            ) : (
                              <IconLayoutRows className="h-5 w-5" />
                            )}
                          </button>
                        )}
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        {hasAutoFormatted
                          ? "Auto-format limit reached (10/10)"
                          : `Generate slide breaks (${autoFormatCount}/${MAX_AUTO_FORMATS})`}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              )}
              <div id="tour-present">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {hasSlideBreaks ? (
                        <Link
                          href={`/d/${droplet.slug}/present`}
                          target="_blank"
                          className="p-2 text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-500"
                        >
                          <IconPresentation className="h-5 w-5" />
                        </Link>
                      ) : (
                        <button
                          aria-disabled="true"
                          onClick={(e) => e.preventDefault()}
                          className="cursor-not-allowed p-2 text-slate-400 dark:text-slate-600"
                        >
                          <IconPresentation className="h-5 w-5" />
                        </button>
                      )}
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      {hasSlideBreaks
                        ? "Preview presentation"
                        : "Add slide breaks to preview presentation"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={onRestartTour}
                      className="p-2 hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      <IconHelp className="h-5 w-5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Replay tour</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <button
                onClick={() => setExpanded(false)}
                className="p-2 hover:text-slate-600 dark:hover:text-slate-300"
              >
                <IconLayoutSidebarLeftCollapse className="h-5 w-5" />
              </button>
            </div>
            <Dialog open={isOpen} onOpenChange={onOpenChange}>
              <DialogContent className="sm:max-w-[825px]">
                <DialogHeader>
                  <DialogTitle>
                    Would you like to announce these changes to everyone
                    enrolled in this droplet?
                  </DialogTitle>
                </DialogHeader>

                <div className="mt-4 flex flex-col gap-4">
                  <Button onClick={handleDropletPost} disabled={isSubmitting}>
                    Share
                  </Button>
                  <Button
                    onClick={() => router.push(`/my-content`)}
                    disabled={isSubmitting}
                  >
                    Not Now
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <div className="-mt-2 flex flex-col space-y-1.5">
              <p className="mt-6 px-4 pb-3 text-2xl leading-7 font-extrabold">
                {droplet.name}
              </p>

              <Link
                id="tour-overview"
                href={`/draft/d/${droplet.slug}`}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  pathname === `/draft/d/${droplet.slug}`
                    ? "bg-[#287697]/10 text-[#287697] dark:bg-[#287697]/20 dark:text-[#4AABCF]"
                    : "text-[#344054] hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                )}
              >
                <IconSearch
                  className={cn(
                    "h-4 w-4 shrink-0",
                    pathname === `/draft/d/${droplet.slug}`
                      ? "text-[#287697] dark:text-[#4AABCF]"
                      : "text-[#667085] dark:text-slate-400",
                  )}
                  stroke={1.8}
                />
                <span className="text-sm leading-none font-medium">
                  Overview
                </span>
                {!!openComments.overview && (
                  <OpenCommentsBadge count={openComments.overview} />
                )}
              </Link>
              <AlertDialog
                open={showAutoFormatConfirm}
                onOpenChange={setShowAutoFormatConfirm}
              >
                <AlertDialogContent className="max-w-md">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Auto-Format Lesson</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will use AI to automatically insert slide breaks and
                      set image layouts in the currently open lesson.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                      You have {MAX_AUTO_FORMATS - autoFormatCount} use
                      {MAX_AUTO_FORMATS - autoFormatCount === 1 ? "" : "s"}{" "}
                      remaining. You can manually adjust slide breaks afterward.
                    </p>
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => handleAutoFormat()}
                      className="bg-amber-500 text-black hover:bg-amber-600"
                    >
                      <IconLayoutRows className="mr-2 h-4 w-4" />
                      Format Slides
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              {/* Add lesson section */}
              {!isFrozen && (
                <div id="tour-add-lesson">
                  <AddLesson
                    droplet={droplet}
                    onAddLesson={addLessonCallback}
                    onAddLessons={addLessonsCallback}
                    availableDroplets={availableDroplets}
                    currentLessonCount={dropletLessons.length}
                  />
                </div>
              )}

              {/* Sortable lessons list */}
              <div id="tour-lessons-list">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={lessons.map((lesson) => lesson.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <ul className="space-y-1.5">
                      {lessons.map((lesson) => (
                        <SortableLesson
                          key={lesson.id}
                          lesson={lesson}
                          droplet={droplet}
                          pathname={pathname}
                          dragDisabled={isFrozen}
                          openComments={openComments.lessons.get(lesson.id)}
                          dot={lessonDots?.[lesson.id]}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
              </div>

              {isProcessing && (
                <div className="p-2 text-center text-sm text-slate-500 dark:text-slate-400">
                  Updating lesson order...
                </div>
              )}
            </div>
          </div>

          <div
            id="tour-bottom-actions"
            className="border-t border-slate-200 p-3 dark:border-slate-700"
          >
            {badge && (badge.picked || (badge.enabled && isAuthor)) && (
              <section aria-labelledby="badge-heading" className="mb-3 px-1">
                <h3
                  id="badge-heading"
                  className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Badge
                </h3>
                {badge.picked ? (
                  <DropletBadge
                    title={badgeTitle(droplet.name, badge.picked.title)}
                    emblemSvg={badge.picked.emblemSvg}
                    size="md"
                  />
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={!!droplet.inReview}
                    onClick={badgeGate.open}
                  >
                    Pick a badge
                  </Button>
                )}
              </section>
            )}
            <div className="mb-3 flex items-center justify-between px-1">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <label
                      id="presentation-toggle-label"
                      className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      <IconPresentation className="h-3.5 w-3.5" />
                      Presentation
                    </label>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    {presentationEnabled
                      ? "Viewers can access presentation mode"
                      : "Viewers cannot access presentation mode"}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <button
                type="button"
                role="switch"
                aria-checked={presentationEnabled}
                aria-labelledby="presentation-toggle-label"
                disabled={isTogglingPresentation}
                onClick={handleTogglePresentation}
                className={cn(
                  "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                  presentationEnabled
                    ? "bg-indigo-500"
                    : "bg-slate-200 dark:bg-slate-700",
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform",
                    presentationEnabled ? "translate-x-4" : "translate-x-0",
                  )}
                />
              </button>
            </div>
            {/* The reviewer panel carries its own checks link */}
            {canScan(user.roles, isAuthor) && !hideReviewActions && (
              <Link
                href={scanHref}
                aria-current={onScanPage ? "page" : undefined}
                className={cn(
                  "mb-2 flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-4 text-sm font-medium text-[#344054] transition-colors hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300",
                  onScanPage &&
                    "border-[#2d7597] bg-[#2d7597]/10 text-[#2d7597] dark:border-[#5ba3c4] dark:bg-[#2d7597]/25 dark:text-[#9fd0e6]",
                )}
              >
                <IconListCheck className="h-4 w-4" aria-hidden="true" />
                Pre-publish checks
              </Link>
            )}
            {/* Wraps so a long action label ("Submit for review", "Send
                feedback") gets its own full-width row instead of overflowing
                the sidebar */}
            <div className="flex flex-wrap gap-2 [&>*]:flex-1 [&>a]:flex-1 [&>button]:flex-1">
              <Link
                href={previewHref}
                onClick={(e) => handlePreviewClick(e, previewHref)}
                className="flex h-10 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-4 text-sm font-medium text-[#344054] transition-colors hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Preview
              </Link>
              {actionButtons.map(({ actionType, buttonText }) => (
                <ContentActionButton
                  key={actionType}
                  droplet={
                    droplet as Parameters<
                      typeof ContentActionButton
                    >[0]["droplet"]
                  }
                  badge={
                    badge && {
                      enabled: badge.enabled,
                      hasBadge: !!badge.picked,
                    }
                  }
                  actionType={actionType}
                  buttonText={buttonText}
                />
              ))}
            </div>
            {canDeleteDraft && (
              <div className="mt-2 flex [&>button]:flex-1">
                <ContentActionButton
                  droplet={
                    droplet as Parameters<
                      typeof ContentActionButton
                    >[0]["droplet"]
                  }
                  actionType="deleteDraft"
                  buttonText="Delete draft"
                />
              </div>
            )}
            {canReview && !hideReviewActions && (
              <ScoreWithAiButton dropletId={droplet.id} />
            )}
          </div>
        </div>
      </aside>
      {badgeGate.dialog}
    </>
  );
}
