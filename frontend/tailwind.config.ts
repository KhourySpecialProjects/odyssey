import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";

// Channel tokens take opacity modifiers; alpha tokens (-soft, -border, hl-*) don't.
const ch = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const full = (name: string) => `var(--${name})`;
const group = (names: string[], prefix: string, fn = ch) =>
  Object.fromEntries(names.map((n) => [n, fn(`${prefix}-${n}`)]));
const semantic = (name: string, extra: Record<string, string> = {}) => ({
  DEFAULT: ch(name),
  soft: full(`${name}-soft`),
  border: full(`${name}-border`),
  icon: ch(`${name}-icon`),
  ...extra,
});

// Brand scale; primary.300/500/600 reuse it.
const brand = {
  DEFAULT: "#2D7597",
  50: "#EEF7FB",
  100: "#D6ECF5",
  200: "#AED8EA",
  300: "#7DBFDC",
  400: "#4AABCF",
  500: "#3790B5",
  600: "#2D7597",
  700: "#265F7C",
  800: "#204F66",
  900: "#1B4155",
};

const config: Config = {
  safelist: [
    {
      pattern: /(bg|text|border)-(emerald|amber|red)-(400|500|700|800|900)/,
    },
  ],
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./ui/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      // Formerly provided by the @lemonsqueezy/wedges plugin; kept so
      // existing `xs:`, `text-5xl`+, and theme-color classes render the same.
      screens: {
        xs: "480px",
      },
      // Corners snap to 6/8/12/16 (md 6, lg 8, xl 12, 2xl 16); names stay Tailwind's.
      borderRadius: { sm: "0.375rem", DEFAULT: "0.375rem", "3xl": "1rem" },
      // Three themed shadows: xs cards, md popovers, lg dialogs (values in globals.css).
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-xs)",
        DEFAULT: "var(--shadow-xs)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-lg)",
        "2xl": "var(--shadow-lg)",
      },
      transitionTimingFunction: { out: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      transitionDuration: { fast: "150ms", base: "200ms", slow: "280ms" },
      maxWidth: { measure: "680px", container: "1200px" },
      fontSize: {
        // Named steps in rem, nothing under 12px, so the browser font size scales them.
        display: ["3.5rem", "3.75rem"],
        title: ["1.875rem", "2.25rem"],
        "title-sm": ["1.5rem", "2rem"],
        "lesson-title": ["2rem", "2.5rem"],
        section: ["1.25rem", "1.75rem"],
        card: ["1.125rem", "1.5rem"],
        lesson: ["1.125rem", "1.875rem"],
        body: ["1rem", "1.5rem"],
        ui: ["0.875rem", "1.25rem"],
        meta: ["0.8125rem", "1.125rem"],
        label: ["0.75rem", "1rem"],
        "5xl": ["3rem", { lineHeight: "3.5rem", letterSpacing: "-0.075rem" }],
        "6xl": [
          "3.75rem",
          { lineHeight: "4.5rem", letterSpacing: "-0.09375rem" },
        ],
        "7xl": ["4.5rem", { lineHeight: "5rem", letterSpacing: "-0.1125rem" }],
        "8xl": ["6rem", { lineHeight: "6.5rem", letterSpacing: "-0.15rem" }],
        "9xl": ["8rem", { lineHeight: "8rem", letterSpacing: "-0.2rem" }],
      },
      // Values live in app/globals.css (light on :root, dark on .dark)
      colors: {
        // One grey family: gray, zinc and neutral are slate.
        gray: colors.slate,
        zinc: colors.slate,
        neutral: colors.slate,
        brand,
        navy: "#0C3354",
        accent: {
          DEFAULT: ch("accent"),
          hover: ch("accent-hover"),
          active: ch("accent-active"),
          text: ch("accent-text"),
          "text-hover": ch("accent-text-hover"),
          strong: ch("accent-strong-text"),
          soft: full("accent-soft"),
          "soft-border": full("accent-soft-border"),
        },
        focus: ch("focus"),
        success: semantic("success"),
        warning: semantic("warning"),
        danger: semantic("danger", {
          fill: ch("danger-fill"),
          "fill-hover": ch("danger-fill-hover"),
        }),
        info: semantic("info"),
        fa: group(["technical", "professional", "personal"], "fa"),
        sea: ch("sea"),
        "sea-route": ch("sea-route"),
        island: group(
          "water land edge path path-done current done locked label tree sand shore flag node node-ring shadow glow".split(
            " ",
          ),
          "island",
        ),
        cov: group(["sea", "shallow", "land", "core", "ink"], "cov"),
        avatar: Object.fromEntries(
          ["brand", "indigo", "emerald", "amber"].flatMap((c) => [
            [`${c}-bg`, full(`avatar-${c}-bg`)],
            [`${c}-fg`, ch(`avatar-${c}-fg`)],
          ]),
        ),
        code: group(["bg", "border", "text", "ln"], "code"),
        "inline-code": {
          bg: ch("inline-code-bg"),
          text: ch("inline-code-text"),
        },
        tok: group(["keyword", "string", "number", "comment", "fn"], "tok"),
        hl: group(["yellow", "green", "blue", "pink"], "hl", full),
        inverse: group(["bg", "text"], "inverse"),
        // Aliases so existing classes keep working (purple primary is gone).
        background: ch("bg-canvas"),
        foreground: ch("text"),
        primary: {
          DEFAULT: ch("accent"),
          300: brand[300],
          500: brand[500],
          600: brand[600],
        },
        secondary: ch("text"),
        destructive: ch("danger-fill"),
        onboarding: "hsl(var(--onboarding) / <alpha-value>)",
        mentor: {
          DEFAULT: "hsl(var(--mentor) / <alpha-value>)",
          text: "hsl(var(--mentor-text) / <alpha-value>)",
          soft: "hsl(var(--mentor-soft) / <alpha-value>)",
          line: "hsl(var(--mentor-line) / <alpha-value>)",
        },
      },
      backgroundColor: {
        canvas: ch("bg-canvas"),
        surface: ch("bg-surface"),
        subtle: ch("bg-subtle"),
        muted: ch("bg-muted"),
        raised: ch("bg-raised"),
        overlay: full("bg-overlay"),
      },
      textColor: {
        fg: ch("text"),
        muted: ch("text-muted"),
        "muted-foreground": ch("text-muted"),
        subtle: ch("text-subtle"),
        ink: ch("text-ink"),
        "on-accent": ch("text-on-accent"),
      },
      borderColor: {
        DEFAULT: ch("border"),
        strong: ch("border-strong"),
        input: ch("border-input"),
      },
      // Tailwind's ring parser can't read <alpha-value>, so use the function form.
      ringColor: {
        DEFAULT: (({ opacityValue }: { opacityValue?: string }) =>
          `rgb(var(--focus) / ${opacityValue ?? 1})`) as unknown as string,
      },
      // Quotes follow the text tokens in both themes (replaces the .dark white rule).
      typography: {
        DEFAULT: {
          css: {
            "--tw-prose-quotes": "rgb(var(--text))",
            "--tw-prose-quote-borders": "rgb(var(--border-strong))",
            "--tw-prose-invert-quotes": "rgb(var(--text))",
            "--tw-prose-invert-quote-borders": "rgb(var(--border-strong))",
          },
        },
      },
      spacing: {
        40: "10rem",
        56: "14rem",
        72: "18rem",
        84: "21rem",
        96: "24rem",
        22: "5.5rem",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        border: {
          to: { "--border-angle": "360deg" },
        },
        sail: {
          "0%": { transform: "translateY(0) rotate(0deg)" },
          "15%": { transform: "translateY(-6px) rotate(1.2deg)" },
          "30%": { transform: "translateY(-2px) rotate(-0.5deg)" },
          "50%": { transform: "translateY(-9px) rotate(1.8deg)" },
          "70%": { transform: "translateY(-3px) rotate(-0.8deg)" },
          "85%": { transform: "translateY(-7px) rotate(0.6deg)" },
          "100%": { transform: "translateY(0) rotate(0deg)" },
        },
        // The lit streak card's celebration (ODY-950). Each plays once; nothing loops.
        // The glow swells, then settles at the opacity-60 it keeps.
        "glow-bloom": {
          "0%": { opacity: "0", transform: "scale(0.5)" },
          "50%": { opacity: "1", transform: "scale(1.3)" },
          "100%": { opacity: "0.6", transform: "scale(1)" },
        },
        "treasure-pop": {
          "0%": { opacity: "0", transform: "scale(0) rotate(-25deg)" },
          "60%": { opacity: "1", transform: "scale(1.2) rotate(8deg)" },
          "80%": { transform: "scale(0.95) rotate(-3deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(0deg)" },
        },
        "ring-burst": {
          "0%": { opacity: "0.9", transform: "scale(0.5)" },
          "100%": { opacity: "0", transform: "scale(2.2)" },
        },
        // Each sparkle sets --sparkle-x and --sparkle-y, where it flies to
        "sparkle-burst": {
          "0%": { opacity: "0", transform: "translate(0, 0) scale(0)" },
          "20%": { opacity: "1" },
          "100%": {
            opacity: "0",
            transform:
              "translate(var(--sparkle-x), var(--sparkle-y)) scale(1) rotate(90deg)",
          },
        },
        "number-roll": {
          "0%": { opacity: "0", transform: "translateY(60%) scale(0.6)" },
          "60%": { opacity: "1", transform: "translateY(-8%) scale(1.15)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "float-up": {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "30%": { opacity: "1" },
          "100%": { opacity: "0", transform: "translateY(-28px)" },
        },
        shine: {
          "0%": { transform: "translateX(-100%) skewX(-20deg)" },
          "100%": { transform: "translateX(400%) skewX(-20deg)" },
        },
        // The header's streak pill as it turns gold: a bounce with a gold flash
        "pill-pop": {
          "0%": {
            transform: "scale(1)",
            boxShadow: "0 0 0 0 rgb(251 191 36 / 0.7)",
          },
          "30%": {
            transform: "scale(1.2)",
            boxShadow: "0 0 18px 6px rgb(251 191 36 / 0.55)",
          },
          "60%": { transform: "scale(0.96)" },
          "100%": {
            transform: "scale(1)",
            boxShadow: "0 0 0 0 rgb(251 191 36 / 0)",
          },
        },
        "pill-ring": {
          "0%": { opacity: "0.8", transform: "scale(1)" },
          "100%": { opacity: "0", transform: "scale(1.5)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        border: "border 2s linear infinite",
        sail: "sail 6s ease-in-out infinite",
        "glow-bloom": "glow-bloom 1.2s ease-out",
        "treasure-pop": "treasure-pop 0.7s ease-out both",
        "ring-burst": "ring-burst 0.8s ease-out both",
        "sparkle-burst": "sparkle-burst 0.9s ease-out both",
        "number-roll": "number-roll 0.5s ease-out both",
        "float-up": "float-up 1s ease-out both",
        shine: "shine 1s ease-in-out both",
        "pill-pop": "pill-pop 0.8s ease-out",
        "pill-ring": "pill-ring 0.9s ease-out both",
      },
    },
  },
  plugins: [
    // `light:` variant (next-themes puts `light`/`dark` on <html>), formerly
    // provided by the @lemonsqueezy/wedges plugin.
    plugin(({ addVariant }) => {
      addVariant("light", "&:is(.light *)");
    }),
    require("tailwindcss-animate"),
    require("@tailwindcss/forms"),
    require("@tailwindcss/typography"),
  ],
} satisfies Config;

export default config;
