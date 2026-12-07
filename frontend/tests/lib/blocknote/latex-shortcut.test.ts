import {
  applyInlineMathStyle,
  parseLatexShortcut,
} from "@/lib/blocknote/latex-shortcut";

describe("parseLatexShortcut", () => {
  it.each([
    "it costs $5 and $10",
    "$5 and $10",
    "$5",
    "Pay $5 or $10 today",
    "$x$",
    "text before $$x^2$$",
    "$$x^2$$ text after",
    "$$$$",
    "$$ $$",
    "",
  ])("leaves %j as plain text", (text) => {
    expect(parseLatexShortcut(text)).toBeNull();
  });

  it("converts a block that is exactly $$...$$ into LaTeX", () => {
    expect(parseLatexShortcut("$$x^2 + y^2$$")).toBe("x^2 + y^2");
    expect(parseLatexShortcut("  $$ \\frac{a}{b} $$ ")).toBe("\\frac{a}{b}");
  });
});

describe("applyInlineMathStyle", () => {
  const text = (t: string, styles: Record<string, boolean> = {}) => ({
    type: "text",
    text: t,
    styles,
  });

  it.each([
    ["it costs $5 and $10", false],
    ["between $5-$10", false],
    ["$x$", true],
    ["$5-$", true],
  ])("leaves %j alone (cursor block: %s)", (t, isCursorBlock) => {
    expect(applyInlineMathStyle([text(t)], isCursorBlock)).toBeNull();
  });

  it("styles the formula and keeps the text around it", () => {
    expect(
      applyInlineMathStyle([text("so $x^2$ is", { bold: true })], true),
    ).toEqual([
      text("so ", { bold: true }),
      text("x^2", { bold: true, inlineLatex: true }),
      text(" is", { bold: true }),
    ]);
  });

  it("styles a formula ending a block the author has left", () => {
    expect(applyInlineMathStyle([text("$x$")], false)).toEqual([
      text("x", { inlineLatex: true }),
    ]);
  });

  it("skips text already styled as math or code", () => {
    const content = [
      text("$x$", { code: true }),
      text("y", { inlineLatex: true }),
    ];
    expect(applyInlineMathStyle(content, false)).toBeNull();
  });
});
