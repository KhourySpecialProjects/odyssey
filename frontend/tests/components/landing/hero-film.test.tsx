import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { HeroFilm } from "@/components/landing/hero-film";
import { CHAPTERS, FRAMES, QUERY } from "@/components/landing/hero-timeline";

const scene = () => screen.getByTestId("film-stage").dataset.scene;
const activeChapter = () =>
  screen.getAllByRole("listitem").find((li) => li.dataset.active === "true")
    ?.textContent ?? null;

/** Plays one moment forward. */
const next = (i: number) =>
  act(() => {
    jest.advanceTimersByTime(FRAMES[i % FRAMES.length].hold);
  });

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
}

describe("HeroFilm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockReducedMotion(false);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens on the Odyssey boat, with nothing to click but Pause", () => {
    render(<HeroFilm />);

    expect(scene()).toBe("logo");
    expect(screen.getByTestId("scene-logo")).toBeVisible();
    expect(screen.getByTestId("scene-lesson")).not.toBeVisible();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByTestId("film-stage")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByRole("figure")).toHaveAccessibleDescription(
      /boat sails off.*voyage moves on to the next island/,
    );
  });

  it("plays every feature in order, lighting each chapter, then loops back to the boat", () => {
    render(<HeroFilm />);

    const scenes: string[] = [];
    const chapters: string[] = [];
    for (let i = 0; i < FRAMES.length; i++) {
      if (scenes.at(-1) !== scene()) scenes.push(scene()!);
      const c = activeChapter();
      if (c && chapters.at(-1) !== c) chapters.push(c);
      if (FRAMES[i].click && FRAMES[i].cursor === "card-0") {
        expect(screen.getByTestId("film-query")).toHaveTextContent(QUERY);
        expect(screen.getByTestId("film-cursor").dataset.target).toBe("card-0");
      }
      next(i);
    }

    expect(scenes).toEqual(["logo", "explore", "lesson", "badge", "voyage"]);
    expect(chapters).toEqual(CHAPTERS.map((c) => c.label));
    expect(scene()).toBe("logo");
    expect(activeChapter()).toBeNull();
  });

  it("stops when paused and carries on when played", () => {
    render(<HeroFilm />);

    fireEvent.click(screen.getByRole("button", { name: "Pause the sample" }));
    act(() => {
      jest.advanceTimersByTime(120_000);
    });
    expect(scene()).toBe("logo");

    fireEvent.click(screen.getByRole("button", { name: "Play the sample" }));
    next(0);
    next(1);
    expect(scene()).toBe("explore");
  });

  it("shows the finished lesson still, with no cursor or Pause, under reduced motion", () => {
    mockReducedMotion(true);
    render(<HeroFilm />);

    expect(scene()).toBe("lesson");
    expect(screen.getByText("That’s right!")).toBeVisible();
    expect(screen.queryByTestId("film-cursor")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(120_000);
    });
    expect(scene()).toBe("lesson");
  });

  it("lists the features the film shows", () => {
    render(<HeroFilm />);

    const list = within(
      screen.getByRole("list", { name: "What the film shows" }),
    );
    expect(list.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      CHAPTERS.map((c) => c.label),
    );
  });
});
