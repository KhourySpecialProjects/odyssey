/** @jest-environment node */
import colors from "tailwindcss/colors";
import config from "@/tailwind.config";
import { cn, CUSTOM_FONT_SIZES } from "@/lib/utils";

// The shared scale (ODY-539): cn() must read the named sizes as sizes, not colours.
const extend = config.theme?.extend as Record<string, Record<string, unknown>>;

describe("cn() with the named type scale", () => {
  it("keeps a text colour next to a named size", () => {
    expect(cn("text-on-accent", "text-ui")).toBe("text-on-accent text-ui");
  });

  it("lets a named size replace a stock size", () => {
    expect(cn("text-sm", "text-ui")).toBe("text-ui");
    expect(cn("text-ui", "text-sm")).toBe("text-sm");
  });

  it("dedupes the named durations and measures", () => {
    expect(cn("duration-200", "duration-fast")).toBe("duration-fast");
    expect(cn("max-w-xl", "max-w-measure")).toBe("max-w-measure");
  });

  it("registers every named size from the config", () => {
    const named = Object.keys(extend.fontSize).filter((k) => !/^\dxl$/.test(k));
    expect([...named].sort()).toEqual([...CUSTOM_FONT_SIZES].sort());
  });
});

describe("scale tokens in the config", () => {
  it("snaps corners to 6/8/12/16px", () => {
    expect(extend.borderRadius).toMatchObject({
      sm: "0.375rem",
      DEFAULT: "0.375rem",
      "3xl": "1rem",
    });
  });

  it("maps every shadow onto xs, md or lg", () => {
    const allowed = new Set(
      ["xs", "md", "lg"].map((n) => `var(--shadow-${n})`),
    );
    for (const v of Object.values(extend.boxShadow))
      expect(allowed).toContain(v);
  });

  it("uses rem for named sizes, none under 12px", () => {
    for (const [, [size]] of Object.entries(extend.fontSize) as [
      string,
      [string],
    ][]) {
      expect(size).toMatch(/rem$/);
      expect(parseFloat(size)).toBeGreaterThanOrEqual(0.75);
    }
  });

  it("aliases gray, zinc and neutral to slate", () => {
    expect(extend.colors.gray).toBe(colors.slate);
    expect(extend.colors.zinc).toBe(colors.slate);
    expect(extend.colors.neutral).toBe(colors.slate);
  });
});
