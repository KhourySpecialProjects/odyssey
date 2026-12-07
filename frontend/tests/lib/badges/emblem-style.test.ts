import { EMBLEM_STYLE_GUIDE } from "@/lib/badges/emblem-style";

describe("EMBLEM_STYLE_GUIDE", () => {
  it.each([
    ['viewBox="0 0 100 100"'],
    ["12 KB"],
    ["No text"],
    ["same overall subject"],
    ["not one lesson"],
    ["line icon"],
    ["#204F66"],
    ["xmlns"],
    ["<foreignObject>"],
  ])("mentions %s", (phrase) => {
    expect(EMBLEM_STYLE_GUIDE).toContain(phrase);
  });
});
