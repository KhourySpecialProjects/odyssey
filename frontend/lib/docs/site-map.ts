/**
 * The /docs site map: the docs nav, in the order Previous and Next follow.
 * Each page's words live in `content/docs/<path>.md` (`/docs` is `index.md`).
 */

export type DocsPage = {
  href: string;
  title: string;
  /** The URL segments after /docs: [] for /docs itself. */
  slug: string[];
};

/** A nav link that leaves the docs, such as What's new at /features. */
export type DocsOutsideLink = { href: string; title: string; outside: true };

export type DocsSection = {
  title: string;
  links: (DocsPage | DocsOutsideLink)[];
};

function page(href: string, title: string): DocsPage {
  const rest = href.replace(/^\/docs\/?/, "");
  return { href, title, slug: rest ? rest.split("/") : [] };
}

export const DOCS_SECTIONS: DocsSection[] = [
  {
    title: "Start here",
    links: [
      page("/docs", "Odyssey docs"),
      page("/docs/lifecycle", "How a droplet goes live"),
    ],
  },
  {
    title: "Create",
    links: [
      page("/docs/create", "Create a droplet"),
      page("/docs/create/access", "Get creator access"),
      page("/docs/create/start", "Start a draft"),
      page("/docs/create/editor", "Use the draft editor"),
      page("/docs/create/overview", "Fill in the Overview"),
    ],
  },
  {
    title: "Write lessons",
    links: [
      page("/docs/lessons", "Build your lessons"),
      page("/docs/lessons/block-editor", "Write in the block editor"),
      page("/docs/lessons/text", "Add text, tables and callouts"),
      page("/docs/lessons/media", "Add images, video and math"),
      page("/docs/lessons/quizzes", "Add quizzes"),
      page("/docs/lessons/code", "Add code, notebooks and sandboxes"),
      page("/docs/lessons/slides", "Turn a lesson into slides"),
      page("/docs/lessons/import", "Import a PDF, PowerPoint or Markdown file"),
      page("/docs/lessons/classic", "Use the Classic editor"),
      page("/docs/lessons/blocks", "Block reference"),
    ],
  },
  {
    title: "Pre-publish checks",
    links: [
      page("/docs/checks", "Run the Pre-publish checks"),
      page("/docs/checks/list", "Pre-publish check reference"),
    ],
  },
  {
    title: "Publish",
    links: [
      page("/docs/publish/submit", "Submit for review"),
      page("/docs/publish/badge", "Pick a badge"),
      page("/docs/publish/feedback", "Answer feedback and resubmit"),
      page("/docs/publish/edit-live", "Change a published droplet"),
      page("/docs/publish/delete", "Delete a draft"),
    ],
  },
  {
    title: "Review",
    links: [
      page("/docs/review", "Review a droplet"),
      page("/docs/review/queue", "Find drafts to review"),
      page("/docs/review/read", "Read a draft"),
      page("/docs/review/comment", "Comment on a draft"),
      page("/docs/review/scorecard", "Score a draft"),
      page("/docs/review/score-with-ai", "Score a draft with AI"),
      page("/docs/review/decide", "Approve or request changes"),
      page("/docs/review/rounds", "Answer replies and review later rounds"),
      page("/docs/review/admin", "Configure review settings"),
    ],
  },
  {
    title: "Reference",
    links: [
      page("/docs/glossary", "Glossary"),
      { href: "/features", title: "What's new", outside: true },
    ],
  },
];

export function isDocsPage(link: DocsPage | DocsOutsideLink): link is DocsPage {
  return !("outside" in link);
}

/** Every docs page, in nav order. */
export const DOCS_PAGES: DocsPage[] = DOCS_SECTIONS.flatMap((section) =>
  section.links.filter(isDocsPage),
);

export function findDocsPage(slug: string[] = []): DocsPage | undefined {
  const href = ["/docs", ...slug].join("/");
  return DOCS_PAGES.find((p) => p.href === href);
}

export function docsSectionOf(href: string): DocsSection | undefined {
  return DOCS_SECTIONS.find((section) =>
    section.links.some((link) => link.href === href),
  );
}

/** The pages before and after this one in nav order. */
export function docsNeighbours(href: string): {
  previous?: DocsPage;
  next?: DocsPage;
} {
  const i = DOCS_PAGES.findIndex((p) => p.href === href);
  if (i === -1) return {};
  return { previous: DOCS_PAGES[i - 1], next: DOCS_PAGES[i + 1] };
}

/** Screenshot sizes, so images keep their space while they load. */
export const DOCS_IMAGES: Record<string, { width: number; height: number }> = {
  "/docs/01-create-page.png": { width: 1440, height: 790 },
  "/docs/02-draft-editor.png": { width: 1440, height: 900 },
  "/docs/03-overview.png": { width: 1440, height: 900 },
  "/docs/04-block-menu.png": { width: 1440, height: 1180 },
  "/docs/05-import-preview.png": { width: 768, height: 810 },
  "/docs/06-checks.png": { width: 1440, height: 900 },
  "/docs/07-badge-section.png": { width: 256, height: 588 },
  "/docs/08-author-comments.png": { width: 1440, height: 900 },
  "/docs/09-review-page.png": { width: 1440, height: 790 },
  "/docs/10-review-bar.png": { width: 1440, height: 900 },
  "/docs/11-comment-box.png": { width: 1440, height: 900 },
  "/docs/12-scorecard.png": { width: 1440, height: 900 },
  "/docs/13-score-with-ai.png": { width: 376, height: 420 },
  "/docs/14-approve-dialog.png": { width: 1440, height: 900 },
  "/docs/19-add-lesson-menu.png": { width: 400, height: 390 },
  "/docs/20-table-callout.png": { width: 818, height: 400 },
  "/docs/21-formula.png": { width: 818, height: 420 },
  "/docs/22-quiz.png": { width: 818, height: 576 },
  "/docs/23-code-block.png": { width: 818, height: 290 },
  "/docs/24-slide-breaks.png": { width: 1300, height: 740 },
  "/docs/25-classic-editor.png": { width: 1040, height: 530 },
  "/docs/26-student-lesson.png": { width: 1300, height: 612 },
  "/docs/27-create-menu.png": { width: 1240, height: 150 },
  "/docs/28-delete-draft.png": { width: 610, height: 350 },
  "/docs/29-check-flags.png": { width: 436, height: 440 },
  "/docs/30-live-copy.png": { width: 1300, height: 372 },
  "/docs/31-submit-dialog.png": { width: 610, height: 300 },
  "/docs/32-reviewer-view.png": { width: 1440, height: 876 },
  "/docs/33-reply-thread.png": { width: 700, height: 470 },
  "/docs/34-scorecard-prompts.png": { width: 1440, height: 776 },
  "/docs/35-statuses.png": { width: 1092, height: 370 },
  "/docs/36-creator-request.png": { width: 694, height: 714 },
  "/docs/37-explore.png": { width: 1094, height: 648 },
  "/docs/38-droplet-page.png": { width: 1300, height: 680 },
  "/docs/39-in-review.png": { width: 870, height: 225 },
  "/docs/40-changes-requested.png": { width: 1019, height: 385 },
  "/docs/41-request-changes.png": { width: 500, height: 348 },
  "/docs/42-new-droplet.png": { width: 504, height: 518 },
  "/docs/43-objectives.png": { width: 869, height: 305 },
  "/docs/44-format-toolbar.png": { width: 836, height: 100 },
  "/docs/45-block-handle-menu.png": { width: 590, height: 104 },
  "/docs/46-notebook-code.png": { width: 755, height: 203 },
  "/docs/47-quiz-not-quite.png": { width: 696, height: 402 },
  "/docs/48-presentation.png": { width: 1280, height: 720 },
  "/docs/49-import-file.png": { width: 792, height: 423 },
  "/docs/50-editor-switch.png": { width: 1000, height: 500 },
  "/docs/51-dismissed-flag.png": { width: 425, height: 344 },
  "/docs/52-edit-live-dialog.png": { width: 536, height: 226 },
  "/docs/53-lessons-to-review.png": { width: 705, height: 300 },
  "/docs/54-score-yourself.png": { width: 356, height: 360 },
  "/docs/55-pending-comment.png": { width: 964, height: 146 },
};
