/** @jest-environment node */
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { docsFilePath, DOCS_CONTENT_DIR } from "@/lib/docs/content";
import {
  docsHeadings,
  parseDocsFile,
  splitNextSteps,
} from "@/lib/docs/markdown";
import {
  DOCS_IMAGES,
  DOCS_PAGES,
  DOCS_SECTIONS,
  docsNeighbours,
  findDocsPage,
} from "@/lib/docs/site-map";

const PUBLIC = path.join(__dirname, "../../public");
const files = DOCS_PAGES.map((page) => {
  const file = docsFilePath(page);
  return { page, file, ...parseDocsFile(fs.readFileSync(file, "utf8")) };
});
const hrefs = new Set(DOCS_SECTIONS.flatMap((s) => s.links.map((l) => l.href)));

describe("docs content", () => {
  it("has a file for every page and no page missing from the nav", () => {
    const onDisk = fs
      .readdirSync(DOCS_CONTENT_DIR, { recursive: true })
      .map(String)
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.join(DOCS_CONTENT_DIR, f))
      .sort();
    expect(onDisk).toEqual(files.map((f) => f.file).sort());
  });

  it.each(files.map((f) => [f.page.href, f] as const))(
    "%s has a lede, a screenshot, unique headings and Next steps last",
    (_, { description, body }) => {
      expect(description.length).toBeGreaterThan(20);
      const prose = body.replace(/^```[\s\S]*?^```/gm, "");
      expect(prose).toMatch(/!\[[^\]]+\]\(\/docs\/[^)]+\.png\)/);
      const ids = docsHeadings(body).map((h) => h.id);
      expect(new Set(ids).size).toBe(ids.length);
      if (ids.includes("next-steps")) expect(ids.at(-1)).toBe("next-steps");
    },
  );

  it("links only to pages that exist", () => {
    const links = files.flatMap(({ body }) =>
      [...body.matchAll(/(?<!!)\[[^\]]*\]\((\/[^)\s#]*)/g)].map((m) => m[1]),
    );
    expect(links.length).toBeGreaterThan(100);
    expect(links.filter((href) => !hrefs.has(href))).toEqual([]);
  });

  it("uses only listed screenshots, at the sizes the page declares", async () => {
    const used = files.flatMap(({ body }) =>
      [...body.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)].map((m) => m[1]),
    );
    expect(used.filter((src) => !DOCS_IMAGES[src])).toEqual([]);
    for (const [src, size] of Object.entries(DOCS_IMAGES)) {
      const meta = await sharp(path.join(PUBLIC, src)).metadata();
      expect([meta.width, meta.height]).toEqual([size.width, size.height]);
    }
  });
});

describe("docs helpers", () => {
  it("reads the lede from front matter", () => {
    expect(
      parseDocsFile('---\ndescription: "Learn how."\n---\n\nBody\n'),
    ).toEqual({ description: "Learn how.", body: "Body" });
  });

  it("lists H2s as plain words, skipping code blocks", () => {
    const body =
      "## Fill in the **Overview**\n```\n## not a heading\n```\n## Add `code` and [links](/x)";
    expect(docsHeadings(body)).toEqual([
      { id: "fill-in-the-overview", text: "Fill in the Overview" },
      { id: "add-code-and-links", text: "Add code and links" },
    ]);
  });

  it.each([
    [
      "Intro\n\n## Next steps\n\n- [A](/docs): a",
      { main: "Intro", nextSteps: "- [A](/docs): a" },
    ],
    ["Intro only", { main: "Intro only" }],
  ])("splits off Next steps from %j", (body, expected) => {
    expect(splitNextSteps(body)).toEqual(expected);
  });

  it("finds pages and their neighbours in nav order", () => {
    expect(findDocsPage()?.href).toBe("/docs");
    expect(findDocsPage(["create", "start"])?.title).toBe("Start a draft");
    expect(findDocsPage(["whats-new"])).toBeUndefined();
    expect(docsNeighbours("/docs")).toEqual({
      next: findDocsPage(["lifecycle"]),
    });
    expect(docsNeighbours("/docs/glossary").next).toBeUndefined();
  });
});
