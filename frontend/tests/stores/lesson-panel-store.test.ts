import { useLessonPanelStore } from "@/stores/lesson-panel-store";

describe("lesson panel store: quiet opens", () => {
  const get = () => useLessonPanelStore.getState();
  beforeEach(() => get().reset());

  it("openQuietly opens the panel and flags it", () => {
    get().openQuietly("notes");
    expect(get()).toMatchObject({ panel: "notes", openedQuietly: true });
  });

  it.each([
    ["setPanel", () => get().setPanel("notes")],
    ["openMentor", () => get().openMentor()],
    ["explain", () => get().explain("x")],
    ["reset", () => get().reset()],
  ])("%s clears the flag", (_name, act) => {
    get().openQuietly("notes");
    act();
    expect(get().openedQuietly).toBe(false);
  });
});

describe("lesson panel store: Mentor closing", () => {
  const get = () => useLessonPanelStore.getState();
  beforeEach(() => get().reset());

  it("requestCloseMentor closes the panel but keeps the conversation until closeMentor", () => {
    get().openMentor();
    get().requestCloseMentor();
    expect(get()).toMatchObject({
      panel: null,
      mentorKept: true,
      mentorClosing: true,
    });
    get().closeMentor();
    expect(get()).toMatchObject({ mentorKept: false, mentorClosing: false });
  });

  it("reopening Mentor mid slide-out, even by Explain, keeps the conversation through tab switches", () => {
    get().openMentor();
    get().requestCloseMentor();
    get().explain("x");
    get().selectTab("notes");
    expect(get().mentorKept).toBe(true);
  });

  it("opening Notes mid slide-out ends the closed conversation", () => {
    get().openMentor();
    get().requestCloseMentor();
    get().setPanel("notes");
    expect(get()).toMatchObject({ mentorKept: false, mentorClosing: false });
  });

  it("requestCloseMentor from Notes leaves nothing pending", () => {
    get().openMentor();
    get().selectTab("notes");
    get().requestCloseMentor();
    expect(get().mentorClosing).toBe(false);
  });
});
