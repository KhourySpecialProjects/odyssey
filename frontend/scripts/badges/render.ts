import { emblemToDataUrl } from "@/lib/badges/emblem";
import type { EmblemOption, Usage } from "@/lib/badges/generate";

export type PreviewResult = {
  name: string;
  options: EmblemOption[];
  usage: Usage;
};

export type PreviewArgs = { droplets: number[]; sample: number; yes: boolean };

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** The page of options per droplet, with a token total at the end. */
export function renderPreview(results: PreviewResult[]): string {
  const sections = results.map((r) => {
    const cards = r.options
      .map((o) => {
        const src = emblemToDataUrl(o.emblemSvg);
        const img = src
          ? `<img src="${escapeHtml(src)}" width="128" height="128" alt="">`
          : "(unusable)";
        return `<figure><div class="medal">${img}</div><figcaption><b>${escapeHtml(o.title)}</b><br>${escapeHtml(o.idea)}</figcaption></figure>`;
      })
      .join("");
    return `<section><h2>${escapeHtml(r.name)} <small>${r.options.length} of 3 options</small></h2><div class="row">${cards || "<p>No options.</p>"}</div></section>`;
  });
  const input = results.reduce((n, r) => n + r.usage.inputTokens, 0);
  const output = results.reduce((n, r) => n + r.usage.outputTokens, 0);
  const calls = results.reduce((n, r) => n + r.usage.calls, 0);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Badge emblem preview</title><style>
body{font-family:system-ui,sans-serif;margin:24px}small{color:#666;font-weight:normal}
.row{display:flex;gap:24px;flex-wrap:wrap}figure{margin:0;text-align:center;width:160px}
.medal{width:128px;height:128px;margin:0 auto 8px;border-radius:50%;background:#000}
figcaption{font-size:13px}</style></head><body><h1>Badge emblem preview</h1>${sections.join("")}
<p><b>Total:</b> ${calls} calls, ${input} input tokens, ${output} output tokens.</p></body></html>`;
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
