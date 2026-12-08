"use client";

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { Sidebar } from "./sidebar";
import { DraftTour, TOUR_KEY } from "./draft-tour";
import { DraftStatusBar } from "./draft-status-bar";
import { SaveStateProvider } from "./save-state-context";
import { Droplet, ReviewChanges, User } from "@/types";
import { isReviewerFor } from "@/lib/review-roles";
import {
  ReviewCommentsProvider,
  SentFeedbackProvider,
  ThreadRefresh,
} from "./review/review-comments-context";
import { ReviewFocusProvider } from "./review/review-focus-context";
import { ReviewPanelDock } from "./review/review-panel-dock";
import { ReviewTranscript } from "./review/review-transcript";
import { ReviewBar } from "./review/review-bar";
import { ReviewProgressProvider } from "./review/review-progress-context";
import { ReviewChangesProvider } from "./review/review-changes-context";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePanelWidth } from "@/hooks/use-panel-width";
import {
  lessonDots,
  publishBlockedReason,
  type PanelScore,
} from "@/lib/review-panel/model";
import type { BadgeInfo } from "@/types/droplet-badge";
import type { ReviewPanelData } from "@/lib/requests/reviews";

interface DraftLayoutShellProps {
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
    | "reviewRound"
    | "submittedAt"
    | "submittedBy"
    | "focusArea"
    | "learningObjectives"
    | "isHidden"
    | "type"
    | "originalDropletId"
    | "difficulty"
    | "presentationEnabled"
  >;
  availableDroplets: Pick<Droplet, "id" | "name" | "slug" | "lessons">[];
  /** The reviewer's panel data; null when it didn't load (only read while reviewing) */
  reviewPanel?: ReviewPanelData | null;
  /** Names for the panel header's "Reviewed by … · Created by …" line */
  reviewMeta?: { reviewerName?: string | null; authorNames?: string[] };
  /** What approving puts live, loaded by the layout so it shows on lesson pages too */
  reviewChanges?: ReviewChanges | null;
  /** The badge feature flag and the live droplet's picked badge */
  badge?: BadgeInfo;
  children: React.ReactNode;
}

/**
 * `<main>` and the dock, which own the panel width, so a drag re-renders only
 * these and not the providers' consumers (ODY-867).
 */
function ReviewFrame({
  expanded,
  reviewing,
  panelMode,
  mainRef,
  onOpen,
  onCollapse,
  transcript,
  children,
}: {
  expanded: boolean;
  reviewing: boolean;
  panelMode: "open" | "rail";
  mainRef: RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onCollapse: () => void;
  transcript: ReactNode;
  children: ReactNode;
}) {
  // 256 is the sidebar's width; the maximum only applies under xl:
  const panelWidth = usePanelWidth(
    "review-panel-width",
    expanded ? 256 : 0,
    reviewing,
  );
  return (
    <>
      <div
        data-review-panel={reviewing ? panelMode : undefined}
        ref={mainRef}
        style={
          reviewing
            ? ({ "--panel-w": `${panelWidth.width}px` } as CSSProperties)
            : undefined
        }
        className={cn(
          "mx-auto w-full flex-1 items-center justify-center rounded-lg transition-all duration-300 motion-reduce:transition-none",
          panelWidth.dragging && "transition-none",
          expanded ? "xl:pl-64" : "xl:pl-0",
          reviewing && [
            "group",
            panelMode === "open" ? "xl:pr-[var(--panel-w,384px)]" : "xl:pr-12",
          ],
        )}
      >
        {children}
      </div>
      {reviewing && (
        <ReviewPanelDock
          mode={panelMode}
          onOpen={onOpen}
          onCollapse={onCollapse}
          resize={panelWidth}
        >
          {transcript}
        </ReviewPanelDock>
      )}
    </>
  );
}

/** Tracks the reviewer's viewed lessons while reviewing; otherwise passes children through. */
function ReviewProgressWrap({
  enabled,
  children,
  reviewChanges,
  ...rest
}: {
  enabled: boolean;
  children: ReactNode;
  reviewChanges: ReviewChanges | null;
} & Omit<React.ComponentProps<typeof ReviewProgressProvider>, "children">) {
  return enabled ? (
    <ReviewProgressProvider {...rest}>
      <ReviewChangesProvider initial={reviewChanges}>
        {children}
      </ReviewChangesProvider>
    </ReviewProgressProvider>
  ) : (
    <>{children}</>
  );
}

export function DraftLayoutShell({
  user,
  isAuthor,
  droplet,
  availableDroplets,
  reviewPanel = null,
  reviewMeta,
  reviewChanges = null,
  badge,
  children,
}: DraftLayoutShellProps) {
  const [expanded, setExpandedState] = useState(true);
  const [panelMode, setPanelMode] = useState<"open" | "rail">("open");
  const [liveScores, setLiveScores] = useState<PanelScore[] | null>(null);
  const isWide = useMediaQuery("(min-width: 1440px)");
  const isXl = useMediaQuery("(min-width: 1280px)");
  const [ready, setReady] = useState(false);
  const [tourRun, setTourRun] = useState(false);

  useEffect(() => {
    const completed = localStorage.getItem(TOUR_KEY);
    if (!completed) {
      const t = setTimeout(() => setTourRun(true), 600);
      return () => clearTimeout(t);
    }
  }, []);

  const restartTour = () => {
    localStorage.removeItem(TOUR_KEY);
    setTourRun(true);
  };

  // A reviewer's comments, shared by the sidebar and the page (ODY-806)
  const reviewing =
    droplet.status !== "published" &&
    !!droplet.inReview &&
    isReviewerFor(user.roles, true, isAuthor);

  // The panel starts open; below 1440 the sidebar starts collapsed, below 1280 the panel is a rail
  useEffect(() => {
    setReady(true);
    if (!reviewing) return;
    if (!window.matchMedia("(min-width: 1440px)").matches) {
      setExpandedState(false);
    }
    if (!window.matchMedia("(min-width: 1280px)").matches) {
      setPanelMode("rail");
    }
  }, [reviewing]);

  // Below 1440 the sidebar and the panel don't share the screen (D6)
  const setExpanded = (open: boolean) => {
    setExpandedState(open);
    if (open && reviewing && !isWide) setPanelMode("rail");
  };
  const openPanel = () => {
    setPanelMode("open");
    if (!isWide) setExpandedState(false);
  };

  // An open drawer (below 1280) covers the page, so the page is inert behind it
  const drawerOpen = ready && reviewing && panelMode === "open" && !isXl;

  // Set on the DOM node: the React 19 runtime Next bundles treats `inert=""` as false
  const mainRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    mainRef.current?.toggleAttribute("inert", drawerOpen);
  }, [drawerOpen]);

  // Crossing below 1280 turns an open panel into a drawer: show the rail instead, no focus move
  const wasXl = useRef(isXl);
  useEffect(() => {
    if (wasXl.current && !isXl) setPanelMode("rail");
    wasXl.current = isXl;
  }, [isXl]);

  const dots = useMemo(
    () =>
      reviewing
        ? lessonDots(
            liveScores ?? reviewPanel?.scores ?? [],
            reviewPanel?.criteria ?? [],
          )
        : {},
    [reviewing, liveScores, reviewPanel?.scores, reviewPanel?.criteria],
  );

  // The feedback sent to the authors, read by them and by non-author reviewers
  const readingFeedback =
    (isAuthor || isReviewerFor(user.roles, true, isAuthor)) &&
    droplet.status !== "published";

  return (
    <ReviewCommentsProvider dropletId={droplet.id} enabled={reviewing}>
      <SentFeedbackProvider
        dropletId={droplet.id}
        enabled={readingFeedback}
        isAuthor={isAuthor}
      >
        <ThreadRefresh dropletId={droplet.id}>
          <ReviewFocusProvider active={reviewing && panelMode === "open"}>
            <SaveStateProvider>
              <div className="flex min-h-screen flex-col md:border-2 md:border-dashed md:border-slate-200 xl:flex-row md:dark:border-slate-700">
                <DraftTour run={tourRun} setRun={setTourRun} />
                <Sidebar
                  droplet={droplet}
                  user={user}
                  isAuthor={isAuthor}
                  availableDroplets={availableDroplets}
                  expanded={expanded}
                  setExpanded={setExpanded}
                  onRestartTour={restartTour}
                  hideReviewActions={reviewing}
                  lessonDots={dots}
                  badge={badge}
                />
                <ReviewProgressWrap
                  enabled={reviewing}
                  reviewChanges={reviewChanges}
                  dropletId={droplet.id}
                  round={droplet.reviewRound ?? 0}
                  reviewerId={user.id ?? 0}
                  lessons={droplet.lessons ?? []}
                >
                  <ReviewFrame
                    expanded={expanded}
                    reviewing={reviewing}
                    panelMode={panelMode}
                    mainRef={mainRef}
                    onOpen={openPanel}
                    onCollapse={() => setPanelMode("rail")}
                    transcript={
                      <ReviewTranscript
                        droplet={droplet}
                        panel={reviewPanel}
                        meta={reviewMeta}
                        onScoresChange={setLiveScores}
                      />
                    }
                  >
                    <DraftStatusBar
                      droplet={droplet}
                      user={user}
                      isAuthor={isAuthor}
                      hidePill={reviewing}
                    />
                    {children}
                    {reviewing && (
                      <ReviewBar
                        droplet={droplet as Droplet}
                        reviewId={reviewPanel?.review?.id}
                        user={user}
                        isAuthor={isAuthor}
                        disabledReason={publishBlockedReason(
                          reviewPanel?.criteria ?? null,
                          liveScores ?? reviewPanel?.scores ?? [],
                        )}
                      />
                    )}
                  </ReviewFrame>
                </ReviewProgressWrap>
              </div>
            </SaveStateProvider>
          </ReviewFocusProvider>
        </ThreadRefresh>
      </SentFeedbackProvider>
    </ReviewCommentsProvider>
  );
}
