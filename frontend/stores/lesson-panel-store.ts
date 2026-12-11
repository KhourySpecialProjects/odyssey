import { create } from "zustand";

export type LessonPanel = "notes" | "mentor" | null;

/** Which right-hand panel is open; shared by the header button and the lesson. */
type LessonPanelState = {
  panel: LessonPanel;
  // The lesson whose wrapper owns `panel`; others read it as closed.
  ownerLessonId: number | null;
  // True while a conversation exists, even when swapped out for Notes.
  mentorKept: boolean;
  mentorAvailable: boolean;
  /** Lesson text Explain sent, waiting for the Mentor panel to ask it (ODY-889) */
  explainSelection: string | null;
  /**
   * Mentor was last opened by Explain. On a wide screen the panel then leaves
   * focus in the lesson, so the selection and its toolbar stay.
   */
  openedByExplain: boolean;
  /** The panel was restored on entering the lesson, so focus stays where it is */
  openedQuietly: boolean;
  /** Bumped when a lesson button switches an open panel's tab (every non-null setPanel and openMentor); the shell then moves focus in. */
  switchFocus: number;
  /** Mentor was closed and is sliding out; the shell ends the conversation when done. */
  mentorClosing: boolean;
  /** Closes the panel now and ends the conversation once it has slid out. */
  requestCloseMentor: () => void;
  setPanel: (panel: LessonPanel) => void;
  /** The panel's own tab list: switches the tab and never moves focus. */
  selectTab: (tab: Exclude<LessonPanel, null>) => void;
  openQuietly: (panel: LessonPanel) => void;
  claim: (lessonId: number) => void;
  openMentor: () => void;
  explain: (selection: string) => void;
  clearExplain: () => void;
  closeMentor: () => void;
  setMentorAvailable: (available: boolean) => void;
  reset: () => void;
};

const INITIAL = {
  panel: null as LessonPanel,
  ownerLessonId: null as number | null,
  mentorKept: false,
  mentorAvailable: false,
  explainSelection: null as string | null,
  openedByExplain: false,
  openedQuietly: false,
  mentorClosing: false,
};
// switchFocus is left out of INITIAL so reset() never looks like a button press

export const useLessonPanelStore = create<LessonPanelState>()((set) => ({
  ...INITIAL,
  switchFocus: 0,
  // Leaving Mentor drops an Explain still waiting for it
  setPanel: (panel) =>
    set((s) => ({
      panel,
      openedByExplain: false,
      openedQuietly: false,
      explainSelection: panel === "mentor" ? s.explainSelection : null,
      switchFocus: panel === null ? s.switchFocus : s.switchFocus + 1,
      // Opening Notes mid slide-out ends the closed conversation; reopening Mentor keeps it
      mentorKept: s.mentorClosing && panel !== "mentor" ? false : s.mentorKept,
      mentorClosing: false,
    })),
  selectTab: (tab) =>
    set((s) => ({
      panel: tab,
      mentorKept:
        tab === "mentor" ? true : s.mentorClosing ? false : s.mentorKept,
      mentorClosing: false,
      openedByExplain: false,
      openedQuietly: false,
      explainSelection: tab === "mentor" ? s.explainSelection : null,
    })),
  openQuietly: (panel) => set({ panel, openedQuietly: true }),
  claim: (ownerLessonId) => set({ ownerLessonId }),
  openMentor: () =>
    set((s) => ({
      panel: "mentor",
      mentorKept: true,
      openedByExplain: false,
      openedQuietly: false,
      mentorClosing: false,
      switchFocus: s.switchFocus + 1,
    })),
  requestCloseMentor: () =>
    set((s) => ({
      panel: s.panel === "mentor" ? null : s.panel,
      mentorClosing: s.panel === "mentor",
      explainSelection: null,
    })),
  explain: (explainSelection) =>
    set({
      panel: "mentor",
      mentorKept: true,
      explainSelection,
      openedByExplain: true,
      openedQuietly: false,
      mentorClosing: false,
    }),
  clearExplain: () => set({ explainSelection: null }),
  closeMentor: () =>
    set((s) => ({
      panel: s.panel === "mentor" ? null : s.panel,
      mentorKept: false,
      mentorClosing: false,
      explainSelection: null,
      openedByExplain: false,
    })),
  setMentorAvailable: (mentorAvailable) => set({ mentorAvailable }),
  reset: () => set(INITIAL),
}));

/** The open panel for this lesson; a previous lesson's stale state reads as closed. */
export function useOwnedPanel(lessonId: number): LessonPanel {
  return useLessonPanelStore((s) =>
    s.ownerLessonId === lessonId ? s.panel : null,
  );
}

/** Whether this lesson has a conversation; another lesson's stale flag reads false. */
export function useOwnedMentorKept(lessonId: number): boolean {
  return useLessonPanelStore(
    (s) => s.ownerLessonId === lessonId && s.mentorKept,
  );
}
