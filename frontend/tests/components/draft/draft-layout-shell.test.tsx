import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DraftLayoutShell } from "@/components/draft/draft-layout-shell";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import type { User } from "@/types";

const sidebarRenders = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/draft/d/intro",
}));
jest.mock("@/components/draft/draft-tour", () => ({
  DraftTour: () => null,
  TOUR_KEY: "tour",
}));
jest.mock("@/components/draft/sidebar", () => ({
  Sidebar: ({
    expanded,
    setExpanded,
    hideReviewActions,
    lessonDots,
  }: {
    expanded: boolean;
    setExpanded: (v: boolean) => void;
    hideReviewActions: boolean;
    lessonDots: Record<number, string>;
  }) => {
    sidebarRenders();
    return (
      <div data-testid="sidebar" data-expanded={expanded}>
        <span data-testid="hide">{String(hideReviewActions)}</span>
        <span data-testid="dots">{JSON.stringify(lessonDots)}</span>
        <button onClick={() => setExpanded(true)}>open sidebar</button>
      </div>
    );
  },
}));
jest.mock("@/components/draft/review/review-comments-context", () => ({
  ReviewCommentsProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  SentFeedbackProvider: ({
    children,
    enabled,
    isAuthor,
  }: {
    children: React.ReactNode;
    enabled: boolean;
    isAuthor: boolean;
  }) => (
    <div
      data-testid="sent-feedback"
      data-enabled={String(enabled)}
      data-author={String(isAuthor)}
    >
      {children}
    </div>
  ),
  ThreadRefresh: ({ children }: { children: React.ReactNode }) => children,
  useSharedReviewComments: () => ({ comments: [{ id: 1 }, { id: 2 }] }),
  useSharedSentFeedback: () => null,
}));
jest.mock("@/components/draft/review/review-bar", () => ({
  ReviewBar: ({ reviewId }: { reviewId?: number | null }) => (
    <div data-testid="review-bar" data-review={String(reviewId)} />
  ),
}));
jest.mock("@/components/draft/review/review-progress-context", () => ({
  ReviewProgressProvider: ({
    children,
    ...props
  }: {
    children: React.ReactNode;
  }) => (
    <div data-testid="progress" data-props={JSON.stringify(props)}>
      {children}
    </div>
  ),
}));
const unmounted = jest.fn();
jest.mock("@/components/draft/review/review-transcript", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    ReviewTranscript: ({ panel }: { panel: unknown }) => {
      useEffect(() => {
        return () => unmounted();
      }, []);
      return (
        <div data-testid="transcript">
          {panel ? "with data" : "no data"}
          <button>first action</button>
          <button>last action</button>
        </div>
      );
    },
  };
});

type Listener = (e: { matches: boolean }) => void;
const listeners = new Set<{ min: number; fn: Listener }>();
let viewport = 0;
let installed = false;
const minOf = (query: string) =>
  Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);

/** Sets the viewport width; matchMedia answers from it and notifies listeners on a change */
const wide = (width: number) => {
  const before = viewport;
  viewport = width;
  Object.defineProperty(document.documentElement, "clientWidth", {
    value: width,
    configurable: true,
  });
  window.dispatchEvent(new Event("resize"));
  if (!installed) {
    installed = true;
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      get matches() {
        return viewport >= minOf(query);
      },
      media: query,
      addEventListener: (_: string, fn: Listener) =>
        listeners.add({ min: minOf(query), fn }),
      removeEventListener: (_: string, fn: Listener) =>
        listeners.forEach((l) => l.fn === fn && listeners.delete(l)),
    })) as never;
  }
  listeners.forEach(({ min, fn }) => {
    if (before >= min !== width >= min) fn({ matches: width >= min });
  });
};

const droplet = {
  id: 3,
  name: "Intro",
  slug: "intro",
  status: "draft",
  inReview: true,
  lessons: [],
} as never;
const editor = {
  id: 9,
  roles: [AuthorizedUserRoleTitle.ContentEditor],
} as unknown as User;

const panel = {
  review: null,
  criteria: [{ id: 1, name: "Tone", order: 0, active: true }],
  latestRun: null,
  positions: {},
  scores: [
    { lessonId: 11, criterionId: 1, value: null, aiValue: 2 },
    { lessonId: 12, criterionId: 1, value: null, aiValue: 5 },
  ],
} as never;

const show = (props: object = {}) =>
  render(
    <DraftLayoutShell
      user={editor}
      isAuthor={false}
      droplet={droplet}
      availableDroplets={[]}
      reviewPanel={panel}
      {...props}
    >
      <p>page</p>
    </DraftLayoutShell>,
  );

const main = () =>
  screen.getByText("page").closest<HTMLElement>("div.mx-auto.w-full.flex-1")!;
const sidebarOpen = () =>
  screen.getByTestId("sidebar").getAttribute("data-expanded");

beforeAll(() => {
  window.PointerEvent = class extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  } as never;
  Element.prototype.setPointerCapture = jest.fn();
});

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("tour", "done");
});

describe("below 1440", () => {
  beforeEach(() => wide(1300));

  it("starts with the panel open and the sidebar collapsed", () => {
    show();

    expect(screen.getByTestId("transcript")).toBeInTheDocument();
    expect(sidebarOpen()).toBe("false");
    expect(main()).toHaveAttribute("data-review-panel", "open");
  });

  it("turns the panel into a rail when the sidebar opens, and back again", async () => {
    show();

    await userEvent.click(screen.getByText("open sidebar"));
    expect(sidebarOpen()).toBe("true");
    expect(screen.getByTestId("transcript")).not.toBeVisible();
    expect(main()).toHaveAttribute("data-review-panel", "rail");

    await userEvent.click(
      screen.getByRole("button", { name: "Open Scorecard" }),
    );
    expect(sidebarOpen()).toBe("false");
    expect(screen.getByTestId("transcript")).toBeVisible();

    await userEvent.click(
      screen.getByRole("button", { name: "Collapse Scorecard" }),
    );
    expect(screen.getByTestId("transcript")).not.toBeVisible();
    expect(unmounted).not.toHaveBeenCalled();
  });

  it("moves focus to the counterpart control between open and rail", async () => {
    show();

    await userEvent.click(
      screen.getByRole("button", { name: "Collapse Scorecard" }),
    );
    expect(
      screen.getByRole("button", { name: "Open Scorecard" }),
    ).toHaveFocus();

    await userEvent.click(
      screen.getByRole("button", { name: "Open Scorecard" }),
    );
    expect(
      screen.getByRole("button", { name: "Collapse Scorecard" }),
    ).toHaveFocus();
  });

  it("shows the comment total on the rail", async () => {
    show();
    await userEvent.click(screen.getByText("open sidebar"));

    expect(screen.getByText("2 comments")).toBeInTheDocument();
  });
});

describe("below 1280", () => {
  it("starts as the rail", () => {
    wide(1100);
    show();

    expect(main()).toHaveAttribute("data-review-panel", "rail");
    expect(
      screen.getByRole("button", { name: "Open Scorecard" }),
    ).toBeInTheDocument();
  });

  it("moves focus into the drawer, closes it with Escape, and makes the page inert behind it", async () => {
    wide(1100);
    show();
    expect(main()).not.toHaveAttribute("inert");

    await userEvent.click(
      screen.getByRole("button", { name: "Open Scorecard" }),
    );
    expect(
      screen.getByRole("button", { name: "Collapse Scorecard" }),
    ).toHaveFocus();
    expect(main()).toHaveAttribute("inert");

    await userEvent.keyboard("{Escape}");

    expect(main()).toHaveAttribute("data-review-panel", "rail");
    expect(main()).not.toHaveAttribute("inert");
    expect(
      screen.getByRole("button", { name: "Open Scorecard" }),
    ).toHaveFocus();
  });

  it("is a modal dialog with Tab wrapped inside it", async () => {
    wide(1100);
    show();
    await userEvent.click(
      screen.getByRole("button", { name: "Open Scorecard" }),
    );

    const dialog = screen.getByRole("dialog", { name: "Scorecard" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    const first = screen.getByRole("button", {
      name: "Collapse Scorecard",
    });
    const last = screen.getByRole("button", { name: "last action" });

    last.focus();
    await userEvent.tab();
    expect(first).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("has no handle in the open drawer", async () => {
    wide(1100);
    show();
    await userEvent.click(
      screen.getByRole("button", { name: "Open Scorecard" }),
    );

    expect(screen.queryByRole("separator")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveClass("w-[384px]", "max-w-full");
  });

  it("closes the drawer from its backdrop", async () => {
    wide(1100);
    show();
    await userEvent.click(
      screen.getByRole("button", { name: "Open Scorecard" }),
    );

    expect(main()).toHaveAttribute("inert");

    await userEvent.click(screen.getByTestId("review-panel-backdrop"));

    expect(main()).toHaveAttribute("data-review-panel", "rail");
    expect(main()).not.toHaveAttribute("inert");
    expect(
      screen.getByRole("button", { name: "Open Scorecard" }),
    ).toHaveFocus();
  });
});

describe("at 1440 and up", () => {
  beforeEach(() => wide(1500));

  it("keeps both open", async () => {
    show();
    await act(async () => {});

    expect(sidebarOpen()).toBe("true");
    expect(screen.getByTestId("transcript")).toBeInTheDocument();
    await userEvent.click(screen.getByText("open sidebar"));
    expect(screen.getByTestId("transcript")).toBeInTheDocument();
  });

  it("is a plain landmark, not a dialog", () => {
    show();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Scorecard" }),
    ).toBeInTheDocument();
    expect(main()).not.toHaveAttribute("inert");
  });

  it("collapses to the rail when the window shrinks below 1280, without moving focus", async () => {
    show();
    await act(async () => {});
    const outside = screen.getByText("open sidebar");
    outside.focus();

    await act(async () => {
      wide(1100);
    });

    expect(main()).toHaveAttribute("data-review-panel", "rail");
    expect(main()).not.toHaveAttribute("inert");
    expect(outside).toHaveFocus();
  });

  it("pads main for the open panel and for the rail", async () => {
    show();
    expect(main()).toHaveClass("group", "xl:pr-[var(--panel-w,384px)]");
    expect(main().style.getPropertyValue("--panel-w")).toBe("384px");
    expect(main()).toHaveAttribute("data-review-panel", "open");

    await userEvent.click(
      screen.getByRole("button", { name: "Collapse Scorecard" }),
    );
    expect(main()).toHaveClass("xl:pr-12");
    expect(main()).toHaveAttribute("data-review-panel", "rail");
  });

  it("resizes main and the panel together from the handle", async () => {
    show();
    const aside = screen.getByRole("complementary", {
      name: "Scorecard",
    });
    expect(aside).toHaveClass("xl:w-[var(--panel-w,384px)]");
    const handle = screen.getByRole("separator", {
      name: "Resize Scorecard",
    });
    expect(handle).toHaveAttribute("aria-controls", aside.id);

    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");

    expect(main().style.getPropertyValue("--panel-w")).toBe("400px");
    expect(aside.style.getPropertyValue("--panel-w")).toBe("400px");
    expect(localStorage.getItem("review-panel-width")).toBe("400");
  });

  it("applies a stored width after mount", async () => {
    localStorage.setItem("review-panel-width", "520");
    show();
    await act(async () => {});

    expect(main().style.getPropertyValue("--panel-w")).toBe("520px");
  });

  it("re-renders only main and the dock while dragging, with no transition", () => {
    show();
    const handle = screen.getByRole("separator");
    const before = sidebarRenders.mock.calls.length;

    fireEvent.pointerDown(handle, { button: 0, clientX: 1000, pointerId: 1 });
    expect(main()).toHaveClass("transition-none");
    fireEvent.pointerUp(handle, { clientX: 900, pointerId: 1 });
    expect(main()).not.toHaveClass("transition-none");

    expect(main().style.getPropertyValue("--panel-w")).toBe("484px");
    expect(sidebarRenders).toHaveBeenCalledTimes(before);
  });

  it.each([
    [1500, 604],
    [1300, 660],
  ])("the maximum at %i is %i", async (width, max) => {
    wide(width);
    show();
    await act(async () => {});
    screen.getByRole("separator").focus();
    await userEvent.keyboard("{End}");

    expect(main().style.getPropertyValue("--panel-w")).toBe(`${max}px`);
  });

  it("has no handle in the rail", async () => {
    show();
    await userEvent.click(
      screen.getByRole("button", { name: "Collapse Scorecard" }),
    );

    expect(screen.queryByRole("separator")).not.toBeInTheDocument();
  });

  it("tells the sidebar to hide the review actions and shows dots", () => {
    show();

    expect(screen.getByTestId("hide")).toHaveTextContent("true");
    expect(screen.getByTestId("dots")).toHaveTextContent(
      JSON.stringify({ 11: "needs_work" }),
    );
  });
});

describe("not reviewing", () => {
  beforeEach(() => wide(1500));

  it.each([
    ["an author", { isAuthor: true }],
    [
      "a draft not in review",
      { droplet: { ...(droplet as object), inReview: false } },
    ],
  ])("has no panel, rail or padding for %s", (_name, props) => {
    show(props);

    expect(screen.queryByTestId("transcript")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open Scorecard" }),
    ).not.toBeInTheDocument();
    expect(main()).not.toHaveAttribute("data-review-panel");
    expect(main()).not.toHaveClass("group");
    expect(screen.getByTestId("hide")).toHaveTextContent("false");
    expect(screen.queryByTestId("review-bar")).not.toBeInTheDocument();
    expect(screen.queryByTestId("progress")).not.toBeInTheDocument();
  });

  it("keeps the top status pill for an author", () => {
    show({ isAuthor: true });

    expect(screen.getByText("In review")).toBeInTheDocument();
  });
});

describe("the review bar (ODY-1004)", () => {
  beforeEach(() => wide(1500));

  it("tracks progress and pins the bar inside main while reviewing, with the top pill hidden", () => {
    show({
      reviewPanel: { ...(panel as object), review: { id: 70 } },
      droplet: {
        ...(droplet as object),
        reviewRound: 2,
        lessons: [{ id: 11, slug: "a" }],
      },
    });

    expect(JSON.parse(screen.getByTestId("progress").dataset.props!)).toEqual({
      dropletId: 3,
      round: 2,
      reviewerId: 9,
      lessons: [{ id: 11, slug: "a" }],
    });
    expect(main()).toContainElement(screen.getByTestId("review-bar"));
    expect(screen.getByTestId("review-bar")).toHaveAttribute(
      "data-review",
      "70",
    );
    expect(screen.queryByText("In review")).not.toBeInTheDocument();
  });
});

describe("the shared sent feedback (ODY-881)", () => {
  const roleless = { id: 5, roles: [] } as unknown as User;

  it.each([
    ["a non-author reviewer", {}, "true", "false"],
    ["an author", { isAuthor: true }, "true", "true"],
    [
      "an author with a reviewer role",
      {
        isAuthor: true,
        user: { id: 9, roles: [AuthorizedUserRoleTitle.SysAdmin] },
      },
      "true",
      "true",
    ],
    ["a role-less non-author", { user: roleless }, "false", "false"],
    [
      "a published draft",
      { droplet: { ...(droplet as object), status: "published" } },
      "false",
      "false",
    ],
  ])("is read for %s", (_name, props, enabled, author) => {
    show(props);

    const provider = screen.getByTestId("sent-feedback");
    expect(provider).toHaveAttribute("data-enabled", enabled);
    expect(provider).toHaveAttribute("data-author", author);
  });
});

describe("reviewing with no panel data", () => {
  it("still shows the panel, for its footer", () => {
    wide(1500);
    show({ reviewPanel: null });

    expect(screen.getByTestId("transcript")).toHaveTextContent("no data");
  });
});
