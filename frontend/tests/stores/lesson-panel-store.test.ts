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
