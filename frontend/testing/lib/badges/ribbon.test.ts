import { badgeTitle, isShortTitleFor, ribbonTitle } from "@/lib/badges/ribbon";

const LONG = "An Introduction to Relational Database Design and Queries"; // 57

describe("ribbonTitle", () => {
  it.each([
    ["  Organizing   Views with Stacks ", null, "Organizing Views with Stacks"],
    ["   ", null, "Badge"],
    ["Intro to SQL", "Ignored Short Title", "Intro to SQL"],
    [LONG, "Relational Database Design", "Relational Database Design"],
    [LONG, null, "An Introduction to Relational Database"],
    ["x".repeat(45), null, "x".repeat(40)],
    ["x".repeat(39) + "😀abc", null, "x".repeat(39)],
  ])("%j with short title %j -> %j", (name, short, expected) => {
    expect(ribbonTitle(name, short)).toBe(expected);
  });
});

describe("isShortTitleFor", () => {
  it.each([
    ["Relational Database Design", true],
    ["Intro to Relational Database Design", true],
    ["Relational DB Design", false],
    ["relational database design!", true],
    ["SQL Database Design", false],
    ["", false],
    ["Relational ".repeat(5), false],
  ])("%j -> %s", (short, expected) => {
    expect(isShortTitleFor(short, LONG)).toBe(expected);
  });

  const CSHARP = "An Introduction to C# Programming and Memory Management";
  it.each([
    ["C# Programming", CSHARP, true],
    ["C++ Programming", CSHARP, false],
    ["C Programming", CSHARP, false],
    [
      "C++ Templates",
      "A Gentle Introduction to C++ Templates and Generics",
      true,
    ],
  ])("keeps + and #: %j for %j -> %s", (short, name, expected) => {
    expect(isShortTitleFor(short, name)).toBe(expected);
  });
});

describe("badgeTitle", () => {
  it.each([
    [
      "a name that fits, whatever was stored",
      "SQL Basics",
      "Intro to SQL",
      "SQL Basics",
    ],
    [
      "the stored short title of the same long name",
      LONG,
      "Relational Database Design",
      "Relational Database Design",
    ],
    [
      "a word cut once a rename leaves the stored title behind",
      LONG,
      "Intro to Python Loops",
      "An Introduction to Relational Database",
    ],
    [
      "a word cut with nothing stored",
      LONG,
      null,
      "An Introduction to Relational Database",
    ],
  ])("%s", (_label, name, stored, expected) => {
    expect(badgeTitle(name, stored)).toBe(expected);
  });
});
