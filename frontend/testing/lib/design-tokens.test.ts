import fs from "fs";
import path from "path";

// Colour tokens in globals.css: names stay in sync across themes and pairs meet WCAG AA.
const css = fs.readFileSync(
  path.join(__dirname, "../../app/globals.css"),
  "utf8",
);
// The rc-, mentor and onboarding blocks are excluded on purpose.
const OWN_TOKEN = /^--(?!mentor|onboarding|rc-)/;

function tokens(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  const block = new RegExp(`(?:^|\\n)\\s*${selector}\\s*\\{([^}]*)\\}`, "g");
  for (const m of css.matchAll(block)) {
    for (const d of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      if (OWN_TOKEN.test(d[1])) out[d[1]] = d[2].trim();
    }
  }
  return out;
}

const light = tokens(":root");
const dark = { ...light, ...tokens("\\.dark") };

type RGBA = [number, number, number, number];
function parse(value: string): RGBA {
  const rgba = value.match(/rgba?\(([^)]+)\)/);
  if (rgba) {
    const [r, g, b, a = "1"] = rgba[1].split(",").map((v) => v.trim());
    return [+r, +g, +b, +a];
  }
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const [r, g, b] = value.split(/\s+/).map(Number);
  return [r, g, b, 1];
}

function luminance([r, g, b]: RGBA): number {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/** WCAG contrast of fg on bg; translucent colours are composited over `under`. */
function contrast(
  theme: Record<string, string>,
  fg: string,
  bg: string,
  under = "--bg-surface",
): number {
  const base = parse(theme[under]);
  const over = (c: RGBA, b: RGBA): RGBA => [
    ...([0, 1, 2].map((i) => c[i] * c[3] + b[i] * (1 - c[3])) as [
      number,
      number,
      number,
    ]),
    1,
  ];
  const back = over(parse(theme[bg]), base);
  const front = over(parse(theme[fg]), back);
  const [a, b] = [luminance(front), luminance(back)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const SURFACES = ["--bg-canvas", "--bg-surface", "--bg-raised"];
const TEXT_PAIRS: [string, string][] = [
  ...SURFACES.flatMap((s): [string, string][] => [
    ["--text", s],
    ["--text-muted", s],
    ["--text-subtle", s],
    ["--text-ink", s],
    ["--accent-text", s],
    ["--danger", s],
  ]),
  ["--text", "--bg-subtle"],
  ["--text-muted", "--bg-subtle"],
  ["--text", "--bg-muted"],
  ["--text-muted", "--bg-muted"],
  ["--text-muted", "--sea"],
  ["--text-on-accent", "--accent"],
  ["--text-on-accent", "--accent-hover"],
  ["--text-on-accent", "--accent-active"],
  ["--text-on-accent", "--danger-fill"],
  ["--accent-strong-text", "--accent-soft"],
  ["--accent-text", "--accent-soft"],
  ["--text", "--accent-soft"],
  ["--accent-text", "--info-soft"],
  ["--accent-text-hover", "--info-soft"],
  ["--success", "--success-soft"],
  ["--warning", "--warning-soft"],
  ["--danger", "--danger-soft"],
  ["--info", "--info-soft"],
  ["--text", "--info-soft"],
  ["--code-text", "--code-bg"],
  ["--code-ln", "--code-bg"],
  ["--tok-keyword", "--code-bg"],
  ["--tok-string", "--code-bg"],
  ["--tok-number", "--code-bg"],
  ["--tok-comment", "--code-bg"],
  ["--tok-fn", "--code-bg"],
  ["--inline-code-text", "--inline-code-bg"],
  ["--inverse-text", "--inverse-bg"],
  ["--avatar-brand-fg", "--avatar-brand-bg"],
  ["--avatar-indigo-fg", "--avatar-indigo-bg"],
  ["--avatar-emerald-fg", "--avatar-emerald-bg"],
  ["--avatar-amber-fg", "--avatar-amber-bg"],
];
const NON_TEXT_PAIRS: [string, string][] = SURFACES.flatMap((s) => [
  ["--border-input", s] as [string, string],
  ["--focus", s] as [string, string],
]);

// Mentor keeps HSL variables; convert them to RGB channels for contrast().
function mentorTheme(block: RegExp, surface: string): Record<string, string> {
  const out: Record<string, string> = {
    "--surface": surface,
    "--white": "255 255 255",
    "--slate-900": "15 23 42",
    "--slate-100": "241 245 249",
  };
  for (const d of css
    .match(block)![1]
    .matchAll(/(--mentor[\w-]*):\s*([\d.]+) ([\d.]+)% ([\d.]+)%;/g)) {
    const [h, sat, l] = [+d[2], +d[3] / 100, +d[4] / 100];
    const a = sat * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      return Math.round(
        255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))),
      );
    };
    out[d[1]] = `${f(0)} ${f(8)} ${f(4)}`;
  }
  return out;
}

describe("design tokens", () => {
  it("lists the token names", () => {
    expect(Object.keys(light).sort()).toMatchSnapshot();
  });

  it("defines every dark token on :root", () => {
    const missing = Object.keys(tokens("\\.dark")).filter((n) => !(n in light));
    expect(missing).toEqual([]);
  });

  it("drops the old purple theme variables", () => {
    for (const n of ["--primary", "--background", "--foreground"]) {
      expect(light[n]).toBeUndefined();
    }
    expect(css).not.toMatch(/--foreground-rgb/);
  });

  it.each([
    ["light", light],
    ["dark", dark],
  ])("text pairs reach 4.5:1 in %s mode", (_name, theme) => {
    const low = TEXT_PAIRS.map(
      ([fg, bg]) => [fg, bg, contrast(theme, fg, bg)] as const,
    ).filter(([, , r]) => r < 4.5);
    expect(low).toEqual([]);
  });

  it.each([
    ["light", light],
    ["dark", dark],
  ])("border-input and focus reach 3:1 in %s mode", (_name, theme) => {
    const low = NON_TEXT_PAIRS.map(
      ([fg, bg]) => [fg, bg, contrast(theme, fg, bg)] as const,
    ).filter(([, , r]) => r < 3);
    expect(low).toEqual([]);
  });

  it("bare ring compiles to the focus colour", async () => {
    const postcss = (await import("postcss")).default;
    const tailwind = (await import("tailwindcss")).default;
    const cfg = (await import("../../tailwind.config")).default;
    const out = await postcss([
      tailwind({ ...cfg, content: [{ raw: "ring focus:ring-2" }] }),
    ]).process("@tailwind base;@tailwind utilities;", { from: undefined });
    expect(out.css).toContain("--tw-ring-color: rgb(var(--focus) / 0.5)");
  });

  it("keeps the brand accent at #2D7597", () => {
    expect(light["--accent"]).toBe("45 117 151");
  });

  // Pairs Mentor components use: text on the page, text on soft, white on the badge.
  it.each([
    [
      "light",
      /:root,\s*\.mentor-on-white\s*\{([^}]*)\}/,
      "255 255 255",
      "--mentor",
      "--slate-900",
    ],
    [
      "dark",
      /\n\s*\.dark\s*\{([^}]*--mentor:[^}]*)\}/,
      dark["--bg-surface"],
      "--mentor-line",
      "--slate-100",
    ],
  ])(
    "Mentor pairs reach 4.5:1 in %s mode",
    (_n, block, surface, badge, body) => {
      const t = mentorTheme(block, surface);
      const pairs = [
        ["--mentor", "--surface"],
        ["--mentor-text", "--surface"],
        ["--mentor-text", "--mentor-soft"],
        ["--white", badge],
        [body, "--mentor-soft"], // mentor-notice body text
      ];
      const low = pairs
        .map(([fg, bg]) => [fg, bg, contrast(t, fg, bg, "--surface")] as const)
        .filter(([, , r]) => r < 4.5);
      expect(low).toEqual([]);
    },
  );
});
