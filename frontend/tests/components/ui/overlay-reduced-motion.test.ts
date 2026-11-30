/** @jest-environment node */
import fs from "fs";
import path from "path";
import postcss from "postcss";
import tailwind from "tailwindcss";

const root = path.resolve(__dirname, "../../..");
const files = [
  "dialog.tsx",
  "sheet.tsx",
  "alert-dialog.tsx",
  "responsive-dialog.tsx",
].map((f) => path.join(root, "components/ui", f));

async function compile(): Promise<postcss.Root> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require(path.join(root, "tailwind.config.ts"));
  const result = await postcss([
    tailwind({
      ...(config.default ?? config),
      content: files.map((f) => ({ raw: fs.readFileSync(f, "utf8") })),
    }),
  ]).process("@tailwind utilities;", { from: undefined });
  return postcss.parse(result.css);
}

describe("overlay reduced motion", () => {
  it("source no longer uses the bare motion-reduce:animate-none", () => {
    for (const f of files) {
      expect(fs.readFileSync(f, "utf8")).not.toMatch(
        /motion-reduce:animate-none/,
      );
    }
  });

  it.each(["open", "closed"])(
    "turns off the %s animation under reduced motion",
    async (state) => {
      const root_ = await compile();
      const name = state === "open" ? "animate-in" : "animate-out";
      let base: postcss.Rule | undefined;
      let reduce: postcss.Rule | undefined;
      let baseIdx = -1;
      let reduceIdx = -1;
      let i = 0;
      root_.walkRules((rule) => {
        i++;
        const inReduce =
          rule.parent?.type === "atrule" &&
          (rule.parent as postcss.AtRule).params.includes(
            "prefers-reduced-motion: reduce",
          );
        if (
          rule.selector.includes(`data-\\[state\\=${state}\\]\\:${name}`) &&
          !inReduce
        ) {
          base = rule;
          baseIdx = i;
        }
        if (
          rule.selector.includes(
            `motion-reduce\\:data-\\[state\\=${state}\\]\\:animate-none`,
          ) &&
          inReduce
        ) {
          reduce = rule;
          reduceIdx = i;
        }
      });
      expect(base).toBeDefined();
      expect(reduce).toBeDefined();
      // Same specificity (class + attribute) and the reduce rule comes later.
      expect(reduce!.selector).toContain("[data-state");
      expect(reduceIdx).toBeGreaterThan(baseIdx);
      const decl = reduce!.nodes.find(
        (n): n is postcss.Declaration =>
          n.type === "decl" && n.prop === "animation",
      );
      expect(decl?.value).toBe("none");
    },
  );
});
