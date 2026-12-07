import { useHighlightModeStore } from "@/stores/highlight-mode-store";

const { persist } = useHighlightModeStore;

describe("highlight-mode-store", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useHighlightModeStore.setState({ color: "#fff300", on: false });
  });

  it("defaults to yellow with the mode off", async () => {
    await persist.rehydrate();
    expect(useHighlightModeStore.getState()).toMatchObject({
      color: "#fff300",
      on: false,
    });
  });

  it("saves the colour per browser and the mode per tab", async () => {
    useHighlightModeStore.getState().setColor("#86efac");
    useHighlightModeStore.getState().setOn(true);

    expect(localStorage.getItem("highlight-color")).toBe("#86efac");
    expect(sessionStorage.getItem("highlight-mode-on")).toBe("1");

    // Reset memory only: setState itself would overwrite what was saved.
    useHighlightModeStore.setState({ color: "#fff300", on: false });
    localStorage.setItem("highlight-color", "#86efac");
    sessionStorage.setItem("highlight-mode-on", "1");
    await persist.rehydrate();
    expect(useHighlightModeStore.getState()).toMatchObject({
      color: "#86efac",
      on: true,
    });
  });

  it("starts off in a new tab but keeps the colour", async () => {
    localStorage.setItem("highlight-color", "#93c5fd");
    await persist.rehydrate();
    expect(useHighlightModeStore.getState()).toMatchObject({
      color: "#93c5fd",
      on: false,
    });
  });

  it("falls back to yellow for an invalid stored colour", async () => {
    localStorage.setItem("highlight-color", "#123456");
    await persist.rehydrate();
    expect(useHighlightModeStore.getState().color).toBe("#fff300");
  });
});
