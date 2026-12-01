import { render, screen } from "@testing-library/react";
import { OpenEndedQuizBlock } from "@/components/droplets/lessons/open-ended-quiz";

describe("OpenEndedQuizBlock", () => {
  const mockQuizData = {
    id: 1,
    questions: [
      {
        id: 1,
        content: "Test question 1",
        correctAnswer: "correct answer 1",
      },
      {
        id: 2,
        content: "Test question 2",
        correctAnswer: "correct answer 2",
      },
    ],
  };

  it("renders the check-in section and description", () => {
    render(<OpenEndedQuizBlock data={mockQuizData} />);

    // One labelled, focusable check-in section; no repeated "Check In" heading
    expect(screen.queryByRole("heading", { name: /check in/i })).toBeNull();
    const section = screen.getByRole("region", { name: "Check-in" });
    expect(section).toHaveAttribute("data-check-in");
    expect(section).toHaveAttribute("tabindex", "-1");
    expect(
      screen.getByText("Test your knowledge and see what you just learned."),
    ).toBeInTheDocument();
  });

  it("renders all questions", () => {
    render(<OpenEndedQuizBlock data={mockQuizData} />);

    expect(screen.getByText("Test question 1")).toBeInTheDocument();
    expect(screen.getByText("Test question 2")).toBeInTheDocument();
  });
});
