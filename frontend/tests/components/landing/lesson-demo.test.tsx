import { render, screen } from "@testing-library/react";
import { LessonScene } from "@/components/landing/lesson-demo";
import { FRAMES, type Frame } from "@/components/landing/hero-timeline";

const first = (pick: (f: Frame) => boolean) => FRAMES.find(pick)!;

const states = () =>
  screen.getAllByTestId("demo-option").map((o) => o.dataset.state);
const streakCount = () => screen.getByTestId("demo-streak-count").textContent;
const mentorOpen = () => screen.getByTestId("demo-mentor").dataset.open;

describe("LessonScene", () => {
  it.each([
    {
      moment: "unanswered",
      frame: first((f) => f.scene === "lesson"),
      options: ["open", "open", "open"],
      shown: [],
      hidden: ["Not quite.", "That’s right!", "Your pick keeps those rows"],
      streak: "3",
      sheet: "false",
    },
    {
      moment: "a wrong pick, explained",
      frame: first((f) => f.picked === "every-student"),
      options: ["wrong", "open", "open"],
      shown: [
        "Not quite.",
        "That's what a LEFT JOIN returns",
        "Ask Mentor why",
      ],
      hidden: ["Your pick keeps those rows"],
      streak: "3",
      sheet: "false",
    },
    {
      moment: "Mentor asked, thinking",
      frame: first((f) => f.asked),
      options: ["wrong", "open", "open"],
      shown: ["Why isn.t .Every student"],
      hidden: ["Your pick keeps those rows", "Ask Mentor why"],
      thinking: true,
      streak: "3",
      sheet: "true",
    },
    {
      moment: "Mentor's reply",
      frame: first((f) => f.replied),
      options: ["wrong", "open", "open"],
      shown: [
        "Your pick keeps those rows",
        "The first paragraph goes into it.",
      ],
      hidden: ["Ask Mentor why", "That’s right!"],
      streak: "3",
      sheet: "true",
    },
    {
      moment: "the right pick",
      frame: first((f) => f.picked === "enrolled"),
      options: ["open", "right", "open"],
      shown: ["That’s right!", "Lesson complete", "next lesson covers outer"],
      hidden: ["Not quite."],
      streak: "4",
      sheet: "false",
    },
  ])(
    "shows $moment",
    ({ frame, options, shown, hidden, thinking = false, streak, sheet }) => {
      render(<LessonScene frame={frame} />);

      const dots = expect(screen.getByTestId("mentor-thinking"));
      if (thinking) dots.toBeVisible();
      else dots.not.toBeVisible();
      expect(states()).toEqual(options);
      for (const text of shown)
        expect(screen.getByText(new RegExp(text))).toBeVisible();
      for (const text of hidden)
        expect(screen.getByText(new RegExp(text))).not.toBeVisible();
      expect(streakCount()).toBe(streak);
      expect(mentorOpen()).toBe(sheet);
    },
  );

  it("closes Mentor's phone sheet as the cursor heads for the right answer", () => {
    render(
      <LessonScene frame={first((f) => f.asked && f.cursor === "enrolled")} />,
    );
    expect(mentorOpen()).toBe("false");
  });
});
