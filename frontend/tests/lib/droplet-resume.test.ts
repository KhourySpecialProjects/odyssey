import { getResumeTarget } from "@/lib/droplet-resume";

const lessons = [
  { id: 30, slug: "c", name: "Third", orderIndex: 2 },
  { id: 10, slug: "a", name: "First", orderIndex: 0 },
  { id: 20, slug: "b", name: "Second", orderIndex: 1 },
];

describe("getResumeTarget", () => {
  it.each([
    ["nothing started", [], "start", "Start lesson 1", "a", "First", 0],
    ["one done", [10], "resume", "Resume lesson 2", "b", "Second", 1],
    ["first skipped", [20], "resume", "Resume lesson 1", "a", "First", 1],
    [
      "gap in the middle",
      [10, 30],
      "resume",
      "Resume lesson 2",
      "b",
      "Second",
      2,
    ],
    ["all done", [10, 20, 30], "review", "Review lessons", "a", "First", 3],
    [
      "ids from other droplets",
      [99, 10],
      "resume",
      "Resume lesson 2",
      "b",
      "Second",
      1,
    ],
  ])("%s", (_name, done, kind, label, slug, caption, completed) => {
    expect(getResumeTarget(lessons, done)).toMatchObject({
      kind,
      label,
      caption,
      completed,
      total: 3,
      lesson: { slug },
    });
  });

  it.each([[undefined], [[]]])("returns null for %p lessons", (empty) => {
    expect(getResumeTarget(empty, [1])).toBeNull();
  });
});
