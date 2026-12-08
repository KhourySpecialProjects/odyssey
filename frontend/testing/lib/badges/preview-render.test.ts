import { createElement, type ReactNode } from "react";
import {
  badgeCss,
  parseArgv,
  renderPreview,
  toHtml,
} from "../../../scripts/badges/render";

describe("parseArgv", () => {
  it("reads repeated droplets, sample and yes", () => {
    expect(
      parseArgv(["--droplet", "3", "--droplet", "4", "--sample", "2", "--yes"]),
    ).toEqual({ droplets: [3, 4], sample: 2, yes: true });
  });

  it.each([
    [[]],
    [["--droplet"]],
    [["--droplet", "abc"]],
    [["--sample", "0"]],
    [["--nope"]],
  ])("rejects %j", (argv) => {
    expect(() => parseArgv(argv)).toThrow();
  });
});

const EMBLEM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle r="3"/></svg>`;

const page = () =>
  renderPreview([
    {
      name: "<b>Droplet</b>",
      options: [{ title: "A & B", idea: "idea", emblemSvg: EMBLEM }],
      usage: { calls: 4, inputTokens: 100, outputTokens: 50 },
    },
  ]);

describe("renderPreview", () => {
  it("escapes titles and shows the token total", () => {
    const html = page();
    expect(html).toContain("&lt;b&gt;Droplet");
    expect(html).toContain("A &amp; B");
    expect(html).toContain('<img src="data:image/svg+xml');
    expect(html).toContain("100 input tokens, 50 output tokens");
  });

  it("shows each option in the real badge frame at lg and sm", () => {
    const html = page();
    expect(html).toContain('viewBox="34 18 712 882"');
    expect(html).toContain('data-part="seal"');
    expect(html).toContain('stroke-width="2.5"');
    expect(html).toContain('data-size="lg"');
    expect(html).toContain('data-size="sm"');
    expect(html).toContain('aria-label="A &amp; B badge"');
    expect(html).not.toContain("</img>");
  });
});

describe("renderPreview for review pages", () => {
  it("shows the droplet id, option numbers and the escaped note", () => {
    const html = renderPreview(
      [
        {
          name: "Droplet",
          dropletId: 7,
          note: "author's options",
          options: [{ title: "T", emblemSvg: EMBLEM }],
          usage: { calls: 0, inputTokens: 0, outputTokens: 0 },
        },
      ],
      "",
      "Badge backfill review",
    );
    expect(html).toContain("#7 Droplet");
    expect(html).toContain("Option 1");
    expect(html).toContain("author&#39;s options".replace("&#39;", "'"));
    expect(html).toContain("<h1>Badge backfill review</h1>");
  });
});

describe("toHtml", () => {
  it("renders hook-free components and drops false children", () => {
    const Box = ({ children }: { children?: ReactNode }) =>
      createElement(
        "div",
        { className: "a", strokeLinecap: "round" },
        children,
      );
    expect(toHtml(createElement(Box, null, false, "x<y"))).toBe(
      '<div class="a" stroke-linecap="round">x&lt;y</div>',
    );
  });
});

describe("badgeCss", () => {
  it("builds the app's Tailwind rules for the badge classes", async () => {
    const css = await badgeCss(page());
    expect(css).toContain("aspect-ratio: 712/882");
    expect(css).toContain("top: 20.3%");
    expect(css).toContain("font-size: 4.4cqw");
  });
});
