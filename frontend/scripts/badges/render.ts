import * as React from "react";
import { createElement, isValidElement, type ReactNode } from "react";
import { DropletBadge } from "@/components/badges/droplet-badge";

// tsx compiles the app's JSX ("jsx": "preserve") to React.createElement on a global React.
(globalThis as { React?: typeof React }).React ??= React;
import { emblemToDataUrl } from "@/lib/badges/emblem";
import type { Usage } from "@/lib/badges/generate";

export type PreviewOption = { title: string; emblemSvg: string; idea?: string };

export type PreviewResult = {
  name: string;
  options: PreviewOption[];
  usage: Usage;
  dropletId?: number;
  note?: string;
};

export type PreviewArgs = { droplets: number[]; sample: number; yes: boolean };

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const VOID_TAGS = new Set(["img", "br", "hr", "input"]);
const KEEP_CASE = new Set(["viewBox", "preserveAspectRatio"]);

const attrName = (prop: string) =>
  prop === "className"
    ? "class"
    : KEEP_CASE.has(prop) || /^(aria|data)-/.test(prop)
      ? prop
      : prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Static HTML for hook-free components (react-dom/server throws under react-server). */
export function toHtml(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number")
    return escapeHtml(String(node));
  if (Array.isArray(node)) return node.map(toHtml).join("");
  if (!isValidElement<Record<string, unknown>>(node)) return "";
  const { type, props } = node;
  if (typeof type === "function")
    return toHtml((type as (p: typeof props) => ReactNode)(props));
  const { children, ...rest } = props;
  if (typeof type !== "string") return toHtml(children as ReactNode);
  const attrs = Object.entries(rest)
    .filter(([, value]) => value != null && value !== false)
    .map(([key, value]) => ` ${attrName(key)}="${escapeHtml(String(value))}"`)
    .join("");
  if (VOID_TAGS.has(type)) return `<${type}${attrs}>`;
  return `<${type}${attrs}>${toHtml(children as ReactNode)}</${type}>`;
}

const badge = (o: PreviewOption, size: "lg" | "sm") =>
  toHtml(
    createElement(DropletBadge, {
      title: o.title,
      emblemSvg: o.emblemSvg,
      size,
    }),
  );

/** The page of options per droplet, each in the real badge at lg and sm, with a token total. */
export function renderPreview(
  results: PreviewResult[],
  css = "",
  title = "Badge emblem preview",
): string {
  const sections = results.map((r) => {
    const cards = r.options
      .map((o, i) => {
        const rejected = emblemToDataUrl(o.emblemSvg)
          ? ""
          : "<br><b>(emblem rejected)</b>";
        return `<figure><div class="sizes">${badge(o, "lg")}${badge(o, "sm")}</div><figcaption><b>Option ${i + 1}</b>${o.idea ? ` ${escapeHtml(o.idea)}` : ""}${rejected}</figcaption></figure>`;
      })
      .join("");
    const heading =
      r.dropletId === undefined ? r.name : `#${r.dropletId} ${r.name}`;
    const note = r.note ? ` &middot; ${escapeHtml(r.note)}` : "";
    return `<section><h2>${escapeHtml(heading)} <small>${r.options.length} of 3 options${note}</small></h2><div class="row">${cards || "<p>No options.</p>"}</div></section>`;
  });
  const input = results.reduce((n, r) => n + r.usage.inputTokens, 0);
  const output = results.reduce((n, r) => n + r.usage.outputTokens, 0);
  const calls = results.reduce((n, r) => n + r.usage.calls, 0);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
body{font-family:system-ui,sans-serif;margin:24px}small{color:#666;font-weight:normal}
*,::before,::after{box-sizing:border-box}img,svg{display:block}
.row{display:flex;gap:32px;flex-wrap:wrap}figure{margin:0;width:360px}
.sizes{display:flex;gap:24px;align-items:flex-end}
figcaption{font-size:13px;margin-top:8px}
${css}</style></head><body><h1>${escapeHtml(title)}</h1>${sections.join("")}
${calls ? `<p><b>Total:</b> ${calls} calls, ${input} input tokens, ${output} output tokens.</p>` : ""}</body></html>`;
}

/** The app's Tailwind utilities for the classes in this page, so the badges render as in Odyssey. */
export async function badgeCss(html: string): Promise<string> {
  const [{ default: postcss }, { default: tailwind }, { default: config }] =
    await Promise.all([
      import("postcss"),
      import("tailwindcss"),
      import("../../tailwind.config"),
    ]);
  const result = await postcss([
    tailwind({
      ...config,
      content: [{ raw: html, extension: "html" }],
      corePlugins: { preflight: false },
    }),
  ]).process("@tailwind utilities;", { from: undefined });
  return result.css;
}

/** The droplet ids and options from the command line; throws on a bad value. */
export function parseArgv(argv: string[]): PreviewArgs {
  const args: PreviewArgs = { droplets: [], sample: 0, yes: false };
  const number = (flag: string, value: string | undefined) => {
    const n = Number(value);
    if (!value || !Number.isInteger(n) || n < 1)
      throw new Error(`${flag} needs a positive whole number`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === "--droplet") args.droplets.push(number(flag, argv[++i]));
    else if (flag === "--sample") args.sample = number(flag, argv[++i]);
    else if (flag === "--yes") args.yes = true;
    else throw new Error(`Unknown option ${flag}`);
  }
  if (!args.droplets.length && !args.sample)
    throw new Error("Give --droplet <id> (repeatable) or --sample <n>");
  return args;
}
