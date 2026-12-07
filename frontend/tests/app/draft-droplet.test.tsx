/**
 * Draft droplet editor routes: layout, overview page and lesson page share one
 * request-deduplicated droplet query and only hand Client Components the data
 * they read.
 */
import { render, screen } from "@testing-library/react";
import DraftLayout from "@/app/(editing)/draft/d/[slug]/layout";
import DraftOverviewPage from "@/app/(editing)/draft/d/[slug]/page";
import DraftLessonPage from "@/app/(editing)/draft/d/[slug]/[lessonSlug]/page";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getCachedDraftDropletBySlug,
  getCachedDraftDropletOptions,
  getCachedUser,
} from "@/lib/requests/cached";
import { getLessonBySlug } from "@/lib/requests/lesson";
import Anthropic from "@anthropic-ai/sdk";
import { requireRole } from "@/lib/auth/require-role";
import { checkDropletContentWrite } from "@/lib/auth/review-freeze";
import { checkRateLimit } from "@/lib/import/rate-limiter";
import { updateDropletFunFact } from "@/lib/requests/droplet";
import { FunFactEditor } from "@/components/draft/metadata/fun-fact-editor";
import { REVIEW_FROZEN_ERROR, REVIEW_FROZEN_MESSAGE } from "@/lib/review-roles";
import { getReviewChanges, getReviewPanel } from "@/lib/requests/reviews";
import { getTags } from "@/lib/requests/tag";
import { DraftLayoutShell } from "@/components/draft/draft-layout-shell";
import { GeneralInfo } from "@/components/draft/metadata/general-info";
import { LessonRenderer } from "@/components/draft/lesson/lesson-renderer";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import {
  SLIDE_BREAK_MARKER,
  SLIDE_BREAK_TYPE,
} from "@/lib/blocknote/slide-break";
import type { AuthorizedUser, Droplet, User } from "@/types";

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock("@/lib/requests/cached", () => ({
  getCachedUser: jest.fn(),
  getCachedDraftDropletBySlug: jest.fn(),
  getCachedDraftDropletOptions: jest.fn(),
}));

jest.mock("@/lib/requests/droplet", () => ({
  updateDropletFunFact: jest.fn(),
}));

jest.mock("@/lib/requests/reviews", () => ({
  getReviewPanel: jest.fn(),
  getReviewChanges: jest.fn(),
}));

jest.mock("@/lib/requests/lesson", () => ({
  getLessonBySlug: jest.fn(),
}));

jest.mock("@/lib/requests/droplet-authors", () => ({
  getAuthorNames: jest.fn(),
}));

jest.mock("@/lib/requests/tag", () => ({
  getTags: jest.fn(),
}));

jest.mock("@/lib/requests/dataset", () => ({
  getDatasetsByDropletId: jest.fn(),
}));

jest.mock("@/lib/import/rate-limiter", () => ({
  checkRateLimit: jest.fn(() => ({ allowed: true })),
  formatRateLimitError: jest.fn(),
}));

jest.mock("@anthropic-ai/sdk", () => jest.fn());

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/auth/review-freeze", () => ({
  checkDropletContentWrite: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => "NOT_FOUND"),
}));

// The reviewer's Overview (ODY-806); its editors arrive as children
jest.mock("@/components/draft/review/overview-review", () => ({
  OverviewReview: ({
    children,
    changes,
  }: {
    children: React.ReactNode;
    changes: unknown;
  }) => (
    <div data-testid="overview-review" data-changes={JSON.stringify(changes)}>
      {children}
    </div>
  ),
}));

// The author's Overview with sent feedback (ODY-807); what it shows without
// feedback arrives as children
jest.mock("@/components/draft/review/overview-feedback", () => ({
  OverviewFeedback: ({
    children,
    canEdit,
    canAddress,
  }: {
    children: React.ReactNode;
    canEdit: boolean;
    canAddress?: boolean;
  }) => (
    <div
      data-testid="overview-feedback"
      data-can-edit={String(canEdit)}
      data-can-address={String(canAddress)}
    >
      {children}
    </div>
  ),
}));

jest.mock("@/components/draft/draft-layout-shell", () => ({
  DraftLayoutShell: jest.fn(() => null),
}));
jest.mock("@/components/draft/lesson/lesson-renderer", () => ({
  LessonRenderer: jest.fn(() => null),
}));
jest.mock("@/components/draft/metadata/general-info", () => ({
  GeneralInfo: jest.fn(() => null),
}));
jest.mock("@/components/draft/metadata/droplet-name", () => ({
  DropletName: () => null,
}));
jest.mock(
  "@/components/draft/metadata/learning-objectives/learning-objectives",
  () => ({ LearningObjectives: () => null }),
);
jest.mock("@/components/draft/metadata/next-steps/next-steps", () => ({
  NextSteps: () => null,
}));
jest.mock("@/components/draft/metadata/overview", () => ({
  Overview: () => null,
}));
jest.mock("@/components/draft/metadata/description", () => ({
  Description: () => null,
}));
jest.mock("@/components/draft/metadata/authors", () => ({
  Authors: () => null,
}));
jest.mock("@/components/draft/metadata/fun-fact-editor", () => ({
  FunFactEditor: jest.fn(() => null),
}));
jest.mock("@/components/draft/metadata/datasets/datasets", () => ({
  Datasets: () => null,
}));
jest.mock("@/components/draft/metadata/clickable-badges", () => ({
  ClickableBadges: () => null,
}));

const mockedGetCurrentUser = jest.mocked(getCurrentUser);
const mockedGetCachedUser = jest.mocked(getCachedUser);
const mockedGetDraftDroplet = jest.mocked(getCachedDraftDropletBySlug);
const mockedGetDropletOptions = jest.mocked(getCachedDraftDropletOptions);
const mockedGetLessonBySlug = jest.mocked(getLessonBySlug);
const mockedGetTags = jest.mocked(getTags);
const mockedShell = jest.mocked(DraftLayoutShell);
const mockedGeneralInfo = jest.mocked(GeneralInfo);
const mockedLessonRenderer = jest.mocked(LessonRenderer);

const { ContentEditor, Faculty, SysAdmin } = AuthorizedUserRoleTitle;

const SESSION_USER = {
  id: 7,
  email: "author@example.com",
  roles: [AuthorizedUserRoleTitle.ContentCreator],
  isActive: true,
} as User;

const DATASETS = [
  {
    id: 1,
    name: "iris.csv",
    format: "csv",
    fileUrl: "https://cdn/iris.csv",
    fileSize: 10,
  },
];

const DRAFT_DROPLET = {
  id: 5,
  name: "Python Basics",
  slug: "python-basics",
  type: "skill",
  focusArea: "technical",
  difficulty: "beginner",
  description: "desc",
  overview: "<p>A long overview</p>",
  isHidden: false,
  status: "draft",
  inReview: false,
  funFact: "fact",
  originalDropletId: 3,
  presentationEnabled: true,
  authorized_users: [{ id: 7 }],
  learningObjectives: [{ id: 1, objective: "Learn" }],
  tags: [{ id: 2, name: "python", slug: "python" }],
  prerequisites: [{ id: 8, name: "Intro", slug: "intro" }],
  postrequisites: [],
  nextSteps: [],
  datasets: DATASETS,
  lessons: [
    {
      id: 11,
      name: "V2 lesson",
      slug: "v2-lesson",
      type: "general",
      orderIndex: 0,
      blocksVersion: "v2",
      blocksV2: [
        { id: "a", type: "paragraph", content: [{ text: "big content" }] },
        { id: "b", type: SLIDE_BREAK_TYPE },
        { id: "c", type: "image", props: { url: "https://cdn/x.png" } },
      ],
      blocks: [],
    },
    {
      id: 12,
      name: "V1 lesson",
      slug: "v1-lesson",
      type: "general",
      orderIndex: 1,
      blocksVersion: "v1",
      blocksV2: null,
      blocks: [
        { id: 1, __component: "droplets.generic", content: SLIDE_BREAK_MARKER },
      ],
    },
  ],
} as unknown as Droplet;

const OPTIONS = [
  {
    id: 20,
    name: "Visible",
    slug: "visible",
    isHidden: false,
    lessons: [{ id: 1, name: "L1", orderIndex: 0 }],
  },
  {
    id: 21,
    name: "Hidden",
    slug: "hidden",
    isHidden: true,
    lessons: [{ id: 2, name: "L2", orderIndex: 0 }],
  },
] as unknown as Droplet[];

const params = (value: Record<string, string>) =>
  Promise.resolve(value) as Promise<never>;

beforeEach(() => {
  jest.clearAllMocks();
  mockedGetCurrentUser.mockResolvedValue(SESSION_USER);
  mockedGetCachedUser.mockResolvedValue({ id: 7 } as AuthorizedUser);
  mockedGetDraftDroplet.mockResolvedValue(DRAFT_DROPLET);
  mockedGetDropletOptions.mockResolvedValue(OPTIONS);
  mockedGetTags.mockResolvedValue([]);
});

describe("draft droplet layout", () => {
  async function renderLayout() {
    const element = await DraftLayout({
      params: params({ slug: "python-basics" }),
      children: <div />,
    });
    render(element as React.ReactElement);
    return mockedShell.mock.calls[0][0];
  }

  it("uses the shared draft droplet and droplet-options queries", async () => {
    const props = await renderLayout();

    expect(mockedGetDraftDroplet).toHaveBeenCalledWith("python-basics");
    expect(mockedGetDropletOptions).toHaveBeenCalled();
    expect(props.availableDroplets).toBe(OPTIONS);
  });

  it("passes the client shell only the droplet fields the sidebar reads", async () => {
    const { droplet } = await renderLayout();

    expect(Object.keys(droplet).sort()).toEqual(
      [
        "difficulty",
        "focusArea",
        "id",
        "inReview",
        "isHidden",
        "learningObjectives",
        "lessons",
        "name",
        "originalDropletId",
        "presentationEnabled",
        "reviewRound",
        "slug",
        "status",
        "submittedAt",
        "submittedBy",
        "type",
      ].sort(),
    );
  });

  it("passes the review round and a trimmed submitter to the shell", async () => {
    mockedGetDraftDroplet.mockResolvedValue({
      ...DRAFT_DROPLET,
      reviewRound: 2,
      submittedAt: "2026-01-02T03:04:05.000Z",
      submittedBy: {
        id: 7,
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
      },
    } as unknown as typeof DRAFT_DROPLET);

    const { droplet } = await renderLayout();

    expect(droplet.reviewRound).toBe(2);
    expect(droplet.submittedAt).toBe("2026-01-02T03:04:05.000Z");
    expect(droplet.submittedBy).toEqual({
      id: 7,
      firstName: "Ada",
      lastName: "Lovelace",
    });
  });

  it("strips lesson content down to slide-break markers", async () => {
    const { droplet } = await renderLayout();
    const [v2Lesson, v1Lesson] = droplet.lessons!;

    expect(v2Lesson.blocksV2).toEqual([{ id: "b", type: SLIDE_BREAK_TYPE }]);
    expect(v2Lesson).toMatchObject({
      id: 11,
      name: "V2 lesson",
      slug: "v2-lesson",
      orderIndex: 0,
      blocksVersion: "v2",
    });
    expect(v1Lesson.blocksV2).toBeNull();
    expect(v1Lesson.blocks).toEqual([
      { id: 1, __component: "droplets.generic", content: SLIDE_BREAK_MARKER },
    ]);
  });

  it("tells the shell whether the caller is an author", async () => {
    expect((await renderLayout()).isAuthor).toBe(true);

    mockedShell.mockClear();
    mockedGetCurrentUser.mockResolvedValue({
      ...SESSION_USER,
      roles: [AuthorizedUserRoleTitle.ContentEditor],
    } as User);
    mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);

    expect((await renderLayout()).isAuthor).toBe(false);
  });

  describe("reviewer panel data (ODY-805)", () => {
    const IN_REVIEW = {
      ...DRAFT_DROPLET,
      inReview: true,
    } as unknown as Droplet;
    const PANEL = { review: null, criteria: [], scores: [], positions: {} };
    const asEditor = () => {
      mockedGetCurrentUser.mockResolvedValue({
        ...SESSION_USER,
        roles: [AuthorizedUserRoleTitle.ContentEditor],
      } as User);
      mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);
    };

    beforeEach(() => {
      mockedGetDraftDroplet.mockResolvedValue(IN_REVIEW);
      jest.mocked(getReviewPanel).mockResolvedValue({
        ok: true,
        error: null,
        data: PANEL,
      } as never);
      jest
        .requireMock("@/lib/requests/droplet-authors")
        .getAuthorNames.mockResolvedValue([{ id: 7, name: "Ada Lovelace" }]);
    });

    it("loads it for a non-author reviewer of an in-review draft", async () => {
      asEditor();

      const props = await renderLayout();

      expect(getReviewPanel).toHaveBeenCalledWith(5);
      expect(props.reviewPanel).toBe(PANEL);
    });

    it("loads what goes live once for a reviewer and passes it to the shell", async () => {
      asEditor();
      const CHANGES = { liveCopy: false, lessons: [], removed: [] };
      jest.mocked(getReviewChanges).mockResolvedValue(CHANGES);

      const props = await renderLayout();

      expect(getReviewChanges).toHaveBeenCalledTimes(1);
      expect(getReviewChanges).toHaveBeenCalledWith(5);
      expect(props.reviewChanges).toBe(CHANGES);
    });

    it("passes the reviewer and author names for the panel header", async () => {
      asEditor();
      mockedGetCachedUser.mockResolvedValue({
        id: 99,
        firstName: "Grace",
        lastName: "Hopper",
      } as AuthorizedUser);

      const props = await renderLayout();

      expect(props.reviewMeta).toEqual({
        reviewerName: "Grace Hopper",
        authorNames: ["Ada Lovelace"],
      });
    });

    it("passes no reviewMeta when the draft is not in review", async () => {
      asEditor();
      mockedGetDraftDroplet.mockResolvedValue(DRAFT_DROPLET);

      expect((await renderLayout()).reviewMeta).toBeUndefined();
    });

    it("passes null when the load fails", async () => {
      asEditor();
      jest.mocked(getReviewPanel).mockResolvedValue({
        ok: false,
        error: "failed",
        data: null,
      } as never);

      expect((await renderLayout()).reviewPanel).toBeNull();
    });

    it("never calls it for an author, even a Content Editor", async () => {
      mockedGetCurrentUser.mockResolvedValue({
        ...SESSION_USER,
        roles: [AuthorizedUserRoleTitle.ContentEditor],
      } as User);

      const props = await renderLayout();

      expect(getReviewPanel).not.toHaveBeenCalled();
      expect(getReviewChanges).not.toHaveBeenCalled();
      expect(props.reviewPanel).toBeNull();
    });

    it("never calls it when the draft is not in review", async () => {
      asEditor();
      mockedGetDraftDroplet.mockResolvedValue(DRAFT_DROPLET);

      await renderLayout();

      expect(getReviewPanel).not.toHaveBeenCalled();
    });
  });

  it("returns notFound for users who are not authors, editors or admins", async () => {
    mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);

    const element = await DraftLayout({
      params: params({ slug: "python-basics" }),
      children: <div />,
    });

    expect(element).toBe("NOT_FOUND");
    expect(mockedShell).not.toHaveBeenCalled();
  });
});

describe("draft droplet overview page", () => {
  it("offers only visible published droplets as prerequisite choices", async () => {
    const element = await DraftOverviewPage({
      params: params({ slug: "python-basics" }),
    });
    render(element as React.ReactElement);

    expect(mockedGetDraftDroplet).toHaveBeenCalledWith("python-basics");
    expect(mockedGeneralInfo.mock.calls[0][0].droplets).toEqual([
      { id: 20, name: "Visible", slug: "visible" },
    ]);
  });
});

describe("draft droplet overview page: review freeze", () => {
  const IN_REVIEW = { ...DRAFT_DROPLET, inReview: true } as unknown as Droplet;

  beforeEach(() => {
    jest
      .requireMock("@/lib/requests/droplet-authors")
      .getAuthorNames.mockResolvedValue([{ id: 7, name: "Ada Lovelace" }]);
  });

  async function renderOverview() {
    const element = await DraftOverviewPage({
      params: params({ slug: "python-basics" }),
    });
    return render(element as React.ReactElement);
  }

  it("shows the banner and the read-only view to an author in review", async () => {
    mockedGetDraftDroplet.mockResolvedValue(IN_REVIEW);

    await renderOverview();

    expect(screen.getByRole("status")).toHaveTextContent(
      "In review. Editing is paused until the reviewer sends it back.",
    );
    expect(screen.getByTestId("frozen-overview")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(
      jest.requireMock("@/lib/requests/droplet-authors").getAuthorNames,
    ).toHaveBeenCalledWith([7]);
    expect(mockedGeneralInfo).not.toHaveBeenCalled();
  });

  it.each([ContentEditor, Faculty, SysAdmin])(
    "freezes an author with the %s role too",
    async (role) => {
      mockedGetCurrentUser.mockResolvedValue({
        ...SESSION_USER,
        roles: [role],
      } as User);
      mockedGetDraftDroplet.mockResolvedValue(IN_REVIEW);

      await renderOverview();

      expect(screen.getByTestId("frozen-overview")).toBeInTheDocument();
    },
  );

  it("gives a non-author reviewer in review the review Overview, with the editors for Edit", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      ...SESSION_USER,
      roles: [ContentEditor],
    } as User);
    mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);
    mockedGetDraftDroplet.mockResolvedValue(IN_REVIEW);

    await renderOverview();

    expect(screen.getByTestId("overview-review")).toBeInTheDocument();
    expect(screen.queryByTestId("frozen-overview")).toBeNull();
    expect(mockedGeneralInfo).toHaveBeenCalled();
  });

  it.each([
    ["a live-copy edit", 3],
    ["a new droplet", undefined],
  ])("asks what goes live for %s", async (_name, originalDropletId) => {
    const changes = { liveCopy: true, lessons: [], removed: [] };
    jest
      .requireMock("@/lib/requests/reviews")
      .getReviewChanges.mockResolvedValue(changes);
    mockedGetCurrentUser.mockResolvedValue({
      ...SESSION_USER,
      roles: [ContentEditor],
    } as User);
    mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);
    mockedGetDraftDroplet.mockResolvedValue({
      ...IN_REVIEW,
      originalDropletId,
    } as Droplet);

    await renderOverview();

    expect(
      jest.requireMock("@/lib/requests/reviews").getReviewChanges,
    ).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("overview-review")).toHaveAttribute(
      "data-changes",
      JSON.stringify(changes),
    );
  });

  it("keeps the editors for an author when the droplet is not in review", async () => {
    await renderOverview();

    expect(screen.queryByTestId("overview-review")).toBeNull();
    expect(screen.queryByTestId("frozen-overview")).toBeNull();
    expect(mockedGeneralInfo).toHaveBeenCalled();
  });

  it("gives an author the sent feedback beside the editors (ODY-807)", async () => {
    await renderOverview();

    const feedback = screen.getByTestId("overview-feedback");
    expect(feedback).toHaveAttribute("data-can-edit", "true");
    expect(feedback).toHaveAttribute("data-can-address", "true");
    expect(mockedGeneralInfo).toHaveBeenCalled();
  });

  it("gives a frozen author the earlier feedback read-only (ODY-807)", async () => {
    mockedGetDraftDroplet.mockResolvedValue(IN_REVIEW);

    await renderOverview();

    const feedback = screen.getByTestId("overview-feedback");
    expect(feedback).toHaveAttribute("data-can-edit", "false");
    expect(feedback).toHaveAttribute("data-can-address", "true");
    expect(feedback).toContainElement(screen.getByTestId("frozen-overview"));
  });

  it("gives a non-author reviewer the feedback with no Mark addressed (ODY-881)", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      ...SESSION_USER,
      roles: [ContentEditor],
    } as User);
    mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);

    await renderOverview();

    const feedback = screen.getByTestId("overview-feedback");
    expect(feedback).toHaveAttribute("data-can-edit", "true");
    expect(feedback).toHaveAttribute("data-can-address", "false");
  });

  it("gives a non-author with no reviewer role no feedback", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      ...SESSION_USER,
      roles: [AuthorizedUserRoleTitle.ContentCreator],
    } as User);
    mockedGetCachedUser.mockResolvedValue({ id: 99 } as AuthorizedUser);

    await renderOverview();

    expect(screen.queryByTestId("overview-feedback")).toBeNull();
  });

  it("is never frozen once published", async () => {
    mockedGetDraftDroplet.mockResolvedValue({
      ...IN_REVIEW,
      status: "published",
    } as Droplet);

    await renderOverview();

    expect(screen.queryByTestId("frozen-overview")).toBeNull();
  });
});

describe("draft lesson page", () => {
  it("uses the droplet query's datasets instead of a separate request", async () => {
    const { getDatasetsByDropletId } = jest.requireMock(
      "@/lib/requests/dataset",
    );
    mockedGetLessonBySlug.mockResolvedValue({ id: 11, name: "V2 lesson" });

    const element = await DraftLessonPage({
      params: params({ slug: "python-basics", lessonSlug: "v2-lesson" }),
      searchParams: Promise.resolve({}),
    });
    render(element as React.ReactElement);

    expect(mockedGetDraftDroplet).toHaveBeenCalledWith("python-basics");
    expect(getDatasetsByDropletId).not.toHaveBeenCalled();
    expect(mockedLessonRenderer.mock.calls[0][0].datasets).toBe(DATASETS);
  });

  it.each([
    ["read", "read"],
    ["other", "comment"],
    [undefined, "comment"],
  ])("?view=%s opens in %s mode", async (view, mode) => {
    mockedGetLessonBySlug.mockResolvedValue({ id: 11, name: "V2 lesson" });

    const element = await DraftLessonPage({
      params: params({ slug: "python-basics", lessonSlug: "v2-lesson" }),
      searchParams: Promise.resolve({ view }),
    });
    render(element as React.ReactElement);

    expect(mockedLessonRenderer.mock.calls[0][0].initialReviewMode).toBe(mode);
  });
});

describe("draft droplet overview page: generateFunFact", () => {
  const create = jest.fn();
  const author = {
    ok: true as const,
    user: { id: 7, email: "a@x.edu", roles: [AuthorizedUserRoleTitle.User] },
  };

  async function generateFunFact() {
    const element = await DraftOverviewPage({
      params: params({ slug: "python-basics" }),
    });
    render(element as React.ReactElement);
    const props = jest.mocked(FunFactEditor).mock.calls[0][0];
    return props.generateFact as () => Promise<string>;
  }

  beforeEach(() => {
    create.mockResolvedValue({ content: [{ type: "text", text: "A fact." }] });
    jest
      .mocked(Anthropic)
      .mockImplementation(() => ({ messages: { create } }) as never);
    jest.mocked(requireRole).mockResolvedValue(author);
    jest.mocked(checkDropletContentWrite).mockResolvedValue({ ok: true });
    jest.mocked(updateDropletFunFact).mockResolvedValue({ success: true });
  });

  it.each([
    [
      "signed out",
      () =>
        jest
          .mocked(requireRole)
          .mockResolvedValue({ ok: false, error: "unauthenticated" }),
      "Failed to save the fun fact.",
    ],
    [
      "not an author",
      () =>
        jest
          .mocked(checkDropletContentWrite)
          .mockResolvedValue({ ok: false, error: "forbidden" }),
      "Failed to save the fun fact.",
    ],
    [
      "in review",
      () =>
        jest
          .mocked(checkDropletContentWrite)
          .mockResolvedValue({ ok: false, error: REVIEW_FROZEN_ERROR }),
      REVIEW_FROZEN_MESSAGE,
    ],
  ])("refuses %s before calling Anthropic", async (_, deny, message) => {
    deny();
    const generate = await generateFunFact();

    await expect(generate()).rejects.toThrow(message);

    expect(Anthropic).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(updateDropletFunFact).not.toHaveBeenCalled();
  });

  it("lets an author through, rate limited by the gate's user", async () => {
    const generate = await generateFunFact();

    await expect(generate()).resolves.toBe("A fact.");

    expect(checkDropletContentWrite).toHaveBeenCalledWith(author.user, 5);
    expect(checkRateLimit).toHaveBeenCalledWith(
      "a@x.edu",
      author.user.roles,
      "fun-fact",
    );
  });
});
