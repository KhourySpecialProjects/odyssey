import type { ComponentProps } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";
import {
  mentorDone,
  mentorHttpErrorResponse,
  mentorSseResponse,
  mentorText,
} from "@/testing/mocks/mentorEventsMock";
import type { Lesson } from "@/types";
import { useMediaQuery } from "@/hooks/use-media-query";
import { MentorHarness } from "./mentor-harness";

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <p>{children}</p>,
}));
jest.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: jest.fn(() => true),
}));
jest.mock("@/lib/requests/mentor-chats", () => ({
  listMentorChats: jest.fn().mockResolvedValue({ ok: true, data: [] }),
  getMentorChat: jest.fn(),
  deleteMentorChat: jest.fn(),
}));
jest.mock("@/components/droplets/lessons/note-taking/lesson-notes", () => ({
  useLessonNoteActions: () => ({ create: jest.fn() }),
  // 3 notes, 1 waiting out its undo window
  useLessonNotes: () => ({ notes: [{}, {}, {}], pendingIds: [1] }),
}));
jest.mock("@/lib/requests/mentor-feedback", () => ({
  saveMentorFeedback: jest.fn(),
}));
jest.mock("@/lib/requests/enrollment", () => ({ getEnrollByID: jest.fn() }));

const lesson = { id: 9, name: "Joins" } as Lesson;
const store = () => useLessonPanelStore.getState();
const composer = () => screen.getByRole("textbox", { name: /ask about/i });
const render_ = (props: Partial<ComponentProps<typeof MentorHarness>> = {}) =>
  render(
    <>
      <button id="ask-mentor-button">Ask Mentor</button>
      <button id="notes-panel-button">Notes toggle</button>
      <MentorHarness lesson={lesson} enrollmentId="5" {...props} />
    </>,
  );
const openOn = (panel: "notes" | "mentor") =>
  act(() => {
    useLessonPanelStore.setState({ ownerLessonId: 9 });
    if (panel === "mentor") store().openMentor();
    else store().setPanel("notes");
  });

beforeEach(async () => {
  // The last test's closing focus timer would otherwise steal this one's focus
  await new Promise((r) => setTimeout(r, 10));
  jest.mocked(useMediaQuery).mockReturnValue(true);
  localStorage.clear();
  localStorage.setItem("mentor-notice-v3", "1");
  store().reset();
  global.fetch = jest.fn(async (_u, init) =>
    mentorSseResponse([mentorText("One "), mentorText("two"), mentorDone()], {
      delayMs: 60,
      signal: (init as RequestInit).signal as AbortSignal,
    }),
  ) as unknown as typeof fetch;
});

describe("Notes and Mentor tabs", () => {
  it.each([
    ["both", true, true, ["Notes (2)", "Mentor"]],
    ["only Notes without Mentor", true, false, []],
    ["only Mentor without an enrollment", false, true, []],
  ])("shows %s", (_name, hasNotes, hasMentor, tabs) => {
    render_({ hasNotes, hasMentor });
    openOn(hasMentor && !hasNotes ? "mentor" : "notes");

    const tabNames = screen.queryAllByRole("tab").map((t) => t.textContent);
    expect(tabNames).toEqual(tabs);
    expect(screen.queryByRole("tablist") !== null).toBe(tabs.length > 0);
  });

  it("the header follows the tab, and clicking a tab switches it", async () => {
    render_();
    openOn("notes");
    expect(screen.getByRole("heading", { name: "Notes" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Close notes" })).toBeVisible();

    await userEvent.click(screen.getByRole("tab", { name: "Mentor" }));

    expect(store().panel).toBe("mentor");
    expect(screen.getByRole("heading", { name: "Mentor" })).toBeVisible();
    expect(screen.getByText("New")).toBeInTheDocument();
    expect(screen.getByText("Reading: Joins")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close Mentor" })).toBeVisible();
    // The tab keeps focus; the panel doesn't pull it into the composer
    expect(screen.getByRole("tab", { name: "Mentor" })).toHaveFocus();
  });

  it("keeps the draft and a streaming answer across a tab switch", async () => {
    render_();
    openOn("mentor");
    await userEvent.type(composer(), "Why?{Enter}");
    await screen.findByRole("button", { name: "Stop" });
    await userEvent.type(composer(), "next ques");

    await userEvent.click(screen.getByRole("tab", { name: /Notes/ }));
    expect(screen.queryByRole("textbox", { name: /ask about/i })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Mentor" }));

    expect(composer()).toHaveValue("next ques");
    expect(await screen.findByText("One two")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(store().mentorKept).toBe(true);
  });

  it("closing Mentor ends the conversation; closing Notes keeps it", async () => {
    render_();
    openOn("mentor");
    await userEvent.click(screen.getByRole("button", { name: "Close Mentor" }));
    expect(store()).toMatchObject({ panel: null, mentorKept: false });

    openOn("mentor");
    await userEvent.click(screen.getByRole("tab", { name: /Notes/ }));
    await userEvent.click(screen.getByRole("button", { name: "Close notes" }));
    expect(store()).toMatchObject({ panel: null, mentorKept: true });
  });

  it.each([
    ["mentor", "Close Mentor", "Ask Mentor"],
    ["notes", "Close notes", "Notes toggle"],
  ] as const)(
    "closing %s returns focus to its button",
    async (tab, close, button) => {
      render_();
      openOn(tab);
      await userEvent.click(await screen.findByRole("button", { name: close }));

      await waitFor(() =>
        expect(screen.getByRole("button", { name: button })).toHaveFocus(),
      );
    },
  );

  it("opening Mentor moves focus to Got it, then the composer", async () => {
    localStorage.clear();
    render_();
    openOn("mentor");

    const gotIt = await screen.findByRole("button", { name: "Got it" });
    await waitFor(() => expect(gotIt).toHaveFocus());
    await userEvent.click(gotIt);
    expect(composer()).toHaveFocus();
  });

  it("on a phone, tapping inside the Mentor tab keeps the panel and the conversation", async () => {
    jest.mocked(useMediaQuery).mockReturnValue(false);
    render_();
    openOn("mentor");

    await userEvent.click(
      await screen.findByRole("button", { name: "Summarize this lesson" }),
    );
    await userEvent.click(composer());
    await userEvent.click(screen.getByRole("tab", { name: /Notes/ }));
    await userEvent.click(screen.getByRole("tab", { name: "Mentor" }));

    expect(store()).toMatchObject({ panel: "mentor", mentorKept: true });
    expect(await screen.findByText("One two")).toBeInTheDocument();
  });

  it("a lock survives a tab switch", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(
      mentorHttpErrorResponse(429, { error: "daily_limit", message: "Done" }),
    );
    render_();
    openOn("mentor");
    await userEvent.type(composer(), "Hi{Enter}");
    await screen.findByRole("alert");

    await userEvent.click(screen.getByRole("tab", { name: /Notes/ }));
    await userEvent.click(screen.getByRole("tab", { name: "Mentor" }));

    expect(composer()).toBeDisabled();
  });
});
