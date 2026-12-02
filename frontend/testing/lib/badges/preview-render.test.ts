import { parseArgv, renderPreview } from "../../../scripts/badges/render";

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

describe("renderPreview", () => {
  it("escapes titles and shows the token total", () => {
    const html = renderPreview([
      {
        name: "<b>Droplet</b>",
        options: [
          {
            title: "A & B",
            idea: "idea",
            emblemSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle r="3"/></svg>`,
          },
        ],
        usage: { calls: 4, inputTokens: 100, outputTokens: 50 },
      },
    ]);
    expect(html).toContain("&lt;b&gt;Droplet");
    expect(html).toContain("A &amp; B");
    expect(html).toContain('<img src="data:image/svg+xml');
    expect(html).toContain("100 input tokens, 50 output tokens");
  });
});
