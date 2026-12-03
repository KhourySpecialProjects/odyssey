import { renameLegacyInlineStyles } from "@/lib/blocknote/legacy-styles";

describe("renameLegacyInlineStyles", () => {
  it("renames the old latex style, keeping other styles and the text", () => {
    const out = renameLegacyInlineStyles([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "x^2", styles: { latex: true, bold: true } },
        ],
      },
    ]);
    expect(out?.[0].content).toEqual([
      { type: "text", text: "x^2", styles: { bold: true, inlineLatex: true } },
    ]);
  });

  it("reaches children and link content", () => {
    const out = renameLegacyInlineStyles([
      {
        type: "paragraph",
        children: [
          {
            type: "paragraph",
            content: [
              {
                type: "link",
                href: "https://x.test",
                content: [{ type: "text", text: "a", styles: { latex: true } }],
              },
            ],
          },
        ],
      },
    ]);
    expect(JSON.stringify(out)).toContain('"inlineLatex":true');
    expect(JSON.stringify(out)).not.toContain('"latex"');
  });

  it("leaves new-name content, math blocks and tables alone", () => {
    const blocks = [
      { type: "latex", props: { content: "x" } },
      {
        type: "paragraph",
        content: [{ type: "text", text: "y", styles: { inlineLatex: true } }],
      },
      { type: "table", content: { type: "tableContent", rows: [] } },
    ];
    expect(renameLegacyInlineStyles(blocks)).toEqual(blocks);
  });

  it("passes undefined through", () => {
    expect(renameLegacyInlineStyles(undefined)).toBeUndefined();
  });
});
