/** @jest-environment node */
jest.mock("server-only", () => ({}));

import type Anthropic from "@anthropic-ai/sdk";
import { sanitizeEmblem } from "@/lib/badges/emblem";
import {
  generateEmblemOptions,
  redrawEmblem,
  validateEmblem,
} from "@/lib/badges/generate";
import type { BadgeDroplet } from "@/lib/badges/prompt";

const droplet: BadgeDroplet = {
  id: 1,
  name: "Intro to SQL",
  description: "Query a database.",
  tags: ["sql"],
  lessons: ["Tables", "SELECT"],
};

const svg = (n: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${20 + n}" fill="none" stroke="#204F66" stroke-width="4"/></svg>`;
const TEXT_SVG = `<svg viewBox="0 0 100 100"><text>SQL</text></svg>`;

const IDEAS = {
  first: "database cylinder",
  second: "speech bubble",
  third: "table grid layout",
};

const usage = {
  input_tokens: 10,
  cache_creation_input_tokens: 5,
  cache_read_input_tokens: 2,
  output_tokens: 7,
};

const reply = (body: unknown, stop_reason = "end_turn") => ({
  stop_reason,
  content: [{ type: "text", text: JSON.stringify(body) }],
  usage,
});

const isIdeasCall = (p: { max_tokens: number }) => p.max_tokens === 1024;

/** Draw calls answer from `draws`, in the order they arrive. */
function fakeClient(
  draws: (() => unknown)[],
  ideas: (() => unknown)[] = [() => reply(IDEAS)],
) {
  const create = jest.fn(async (params: { max_tokens: number }) => {
    const next = (isIdeasCall(params) ? ideas : draws).shift();
    if (!next) throw new Error("unexpected call");
    return next();
  });
  return {
    create,
    client: { messages: { create } } as unknown as Anthropic,
  };
}

const run = (client: Anthropic, now = () => 0) =>
  generateEmblemOptions(droplet, { deadline: 50_000 }, { client, now });

describe("validateEmblem", () => {
  it("returns the sanitized svg", () => {
    expect(validateEmblem(svg(0))).toBe(sanitizeEmblem(svg(0)));
  });

  it.each([
    ["text", TEXT_SVG],
    ["tspan", `<svg viewBox="0 0 100 100"><tspan>x</tspan></svg>`],
    ["wrong viewBox", `<svg viewBox="0 0 24 24"><circle r="3"/></svg>`],
    ["no viewBox", `<svg><circle r="3"/></svg>`],
    ["not svg", "hello"],
    ["viewBox only on a child", `<svg><g viewBox="0 0 100 100"/></svg>`],
  ])("rejects %s", (_n, raw) => {
    expect(validateEmblem(raw)).toBeNull();
  });

  it("never lets scripts or handlers through", () => {
    const evil = `<svg viewBox="0 0 100 100" onload="x()"><script>alert(1)</script><circle r="3" onclick="y()"/></svg>`;
    const out = validateEmblem(evil);
    expect(out).toBe(sanitizeEmblem(evil));
    expect(out).not.toMatch(/script|onload|onclick/i);
  });
});

describe("generateEmblemOptions", () => {
  it("happy path: 4 calls, 3 options, usage summed", async () => {
    const { client, create } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: svg(1) }),
      () => reply({ svg: svg(2) }),
    ]);
    const res = await run(client);
    expect(create).toHaveBeenCalledTimes(4);
    expect(res.options.map((o) => o.idea)).toEqual([
      "database cylinder",
      "speech bubble",
      "table grid layout",
    ]);
    // The ribbon title is the droplet's name on every option
    expect(res.options.map((o) => o.title)).toEqual(
      Array(3).fill("Intro to SQL"),
    );
    expect(res.options.map((o) => o.emblemSvg)).toEqual(
      [0, 1, 2].map((n) => sanitizeEmblem(svg(n))),
    );
    expect(res.usage).toEqual({ calls: 4, inputTokens: 68, outputTokens: 28 });
  });

  describe("a name too long for the ribbon", () => {
    const longName =
      "An Introduction to Relational Database Design and Queries";
    const draws = () => [0, 1, 2].map((n) => () => reply({ svg: svg(n) }));
    const runLong = (client: Anthropic) =>
      generateEmblemOptions(
        { ...droplet, name: longName },
        { deadline: 50_000 },
        { client, now: () => 0 },
      );

    it.each([
      [
        "uses Claude's short title",
        [() => reply({ ...IDEAS, title: "Relational Database Design" })],
        2,
        "Relational Database Design",
      ],
      [
        "retries once when the title isn't made of the name's own words",
        [
          () => reply({ ...IDEAS, title: "SQL Schemas" }),
          () => reply({ ...IDEAS, title: "Database Design" }),
        ],
        3,
        "Database Design",
      ],
      [
        "cuts at a word, with no ellipsis, when both answers lack a title",
        [() => reply(IDEAS), () => reply({ ...IDEAS, title: "x".repeat(41) })],
        3,
        "An Introduction to Relational Database",
      ],
    ])("%s", async (_name, ideas, ideaCalls, title) => {
      const { client, create } = fakeClient(draws(), ideas);
      const res = await runLong(client);
      expect(create).toHaveBeenCalledTimes(ideaCalls + 2);
      expect(res.options.map((o) => o.title)).toEqual(Array(3).fill(title));
    });
  });

  it("sends the model, effort, max_tokens and a json_schema format", async () => {
    const { client, create } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: svg(1) }),
      () => reply({ svg: svg(2) }),
    ]);
    await run(client);
    const calls = create.mock.calls as unknown as [
      Record<string, any>,
      Record<string, any>,
    ][];
    const [ideasParams] = calls[0];
    const [drawParams, opts] = calls[1];
    expect(ideasParams).toMatchObject({
      model: "claude-sonnet-5-5",
      max_tokens: 1024,
      output_config: { effort: "low", format: { type: "json_schema" } },
    });
    expect(drawParams).toMatchObject({
      model: "claude-sonnet-5-5",
      max_tokens: 4096,
      output_config: { effort: "low", format: { type: "json_schema" } },
    });
    expect(drawParams.thinking).toBeUndefined();
    expect(opts.maxRetries).toBe(1);
    expect(opts.signal).toBeInstanceOf(AbortSignal);
  });

  it("starts all 3 draws before any resolves", async () => {
    let started = 0;
    const releases: (() => void)[] = [];
    const create = jest.fn(async (params: { max_tokens: number }) => {
      if (isIdeasCall(params)) return reply(IDEAS);
      const n = ++started;
      await new Promise<void>((r) => releases.push(r));
      return reply({ svg: svg(n) });
    });
    const p = run({ messages: { create } } as unknown as Anthropic);
    await new Promise((r) => setTimeout(r, 20));
    expect(started).toBe(3);
    releases.forEach((r) => r());
    expect((await p).options).toHaveLength(3);
  });

  it("redraws a slot with text once and replaces it (5 calls)", async () => {
    const { client, create } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: TEXT_SVG }),
      () => reply({ svg: svg(2) }),
      () => reply({ svg: svg(3) }),
    ]);
    const res = await run(client);
    expect(create).toHaveBeenCalledTimes(5);
    expect(res.options).toHaveLength(3);
    expect(res.options[1].idea).toBe("speech bubble");
  });

  it("drops a slot that is invalid twice", async () => {
    const { client } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: TEXT_SVG }),
      () => reply({ svg: svg(2) }),
      () => reply({ svg: TEXT_SVG }),
    ]);
    const res = await run(client);
    expect(res.options.map((o) => o.idea)).toEqual([
      "database cylinder",
      "table grid layout",
    ]);
  });

  it("redraws the second of two identical draws", async () => {
    const { client, create } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: svg(0) }),
      () => reply({ svg: svg(2) }),
      () => reply({ svg: svg(5) }),
    ]);
    const res = await run(client);
    expect(create).toHaveBeenCalledTimes(5);
    expect(res.options.map((o) => o.emblemSvg)).toEqual(
      [0, 5, 2].map((n) => sanitizeEmblem(svg(n))),
    );
  });

  it("drops a redraw that repeats another option", async () => {
    const { client } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: TEXT_SVG }),
      () => reply({ svg: svg(2) }),
      () => reply({ svg: svg(0) }),
    ]);
    expect((await run(client)).options).toHaveLength(2);
  });

  it("retries the ideas call after a refusal", async () => {
    const { client, create } = fakeClient(
      [
        () => reply({ svg: svg(0) }),
        () => reply({ svg: svg(1) }),
        () => reply({ svg: svg(2) }),
      ],
      [() => reply({}, "refusal"), () => reply(IDEAS)],
    );
    const res = await run(client);
    expect(res.options).toHaveLength(3);
    expect(create).toHaveBeenCalledTimes(5);
  });

  it("gives [] and makes no draws when the ideas call fails twice", async () => {
    const { client, create } = fakeClient(
      [],
      [
        () => reply({}, "refusal"),
        () => reply({ first: "", second: "", third: "" }),
      ],
    );
    const res = await run(client);
    expect(res.options).toEqual([]);
    expect(create).toHaveBeenCalledTimes(2);
    expect(res.usage.calls).toBe(2);
  });

  it("counts rejected calls as attempts, with no tokens", async () => {
    const fail = () => {
      throw new Error("overloaded");
    };
    const { client } = fakeClient([], [fail, fail]);
    const res = await run(client);
    expect(res.usage).toEqual({ calls: 2, inputTokens: 0, outputTokens: 0 });
  });

  it("doesn't retry the ideas call with under 25 s left", async () => {
    const { client, create } = fakeClient([], [() => reply({}, "refusal")]);
    const res = await generateEmblemOptions(
      droplet,
      { deadline: 20_000 },
      { client, now: () => 0 },
    );
    expect(res.options).toEqual([]);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("caps each call's timeout at the time left before the deadline", async () => {
    const timeout = jest.spyOn(AbortSignal, "timeout");
    const { client } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => reply({ svg: svg(1) }),
      () => reply({ svg: svg(2) }),
    ]);
    await generateEmblemOptions(
      droplet,
      { deadline: 5_000 },
      { client, now: () => 0 },
    );
    const ms = timeout.mock.calls.map(([n]) => n);
    expect(ms).toHaveLength(4);
    expect(Math.max(...ms)).toBe(5_000);
    timeout.mockRestore();
  });

  it("redraws after an AbortError", async () => {
    const abort = () => {
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    };
    const { client, create } = fakeClient([
      () => reply({ svg: svg(0) }),
      abort,
      () => reply({ svg: svg(2) }),
      () => reply({ svg: svg(3) }),
    ]);
    const res = await run(client);
    expect(create).toHaveBeenCalledTimes(5);
    expect(res.options).toHaveLength(3);
  });

  it("doesn't redraw with under 12 s left", async () => {
    let t = 0;
    const abort = () => {
      throw new Error("aborted");
    };
    const { client, create } = fakeClient([
      () => reply({ svg: svg(0) }),
      () => {
        t = 40_000;
        return abort();
      },
      () => reply({ svg: svg(2) }),
    ]);
    const res = await run(client, () => t);
    expect(create).toHaveBeenCalledTimes(4);
    expect(res.options).toHaveLength(2);
  });
});

describe("redrawEmblem", () => {
  it("returns one validated svg", async () => {
    const { client, create } = fakeClient([() => reply({ svg: svg(4) })]);
    const res = await redrawEmblem(
      droplet,
      "table grid",
      ["speech bubble"],
      { deadline: 50_000 },
      { client, now: () => 0 },
    );
    expect(res.emblemSvg).toBe(sanitizeEmblem(svg(4)));
    expect(res.usage.calls).toBe(1);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("returns null on a bad draw", async () => {
    const { client } = fakeClient([() => reply({ svg: TEXT_SVG })]);
    const res = await redrawEmblem(
      droplet,
      "x",
      [],
      { deadline: 50_000 },
      { client, now: () => 0 },
    );
    expect(res.emblemSvg).toBeNull();
  });
});
