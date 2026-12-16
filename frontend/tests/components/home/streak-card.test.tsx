import { render, screen } from "@testing-library/react";
import { StreakCardBody } from "@/components/home/streak-card-body";
import { makeStreak } from "@/testing/mocks/streakMock";
import { useStreakStore } from "@/stores/streak-store";

beforeEach(() => useStreakStore.setState({ streak: null }));

describe("StreakCardBody", () => {
  it.each([
    [0, false, "Finish any lesson to start your streak."],
    [3, false, "Finish a lesson today to make it 4."],
    [3, true, "Done for today. Come back tomorrow to make it 4."],
  ])("streak %i, lit today %s", (current, litToday, hint) => {
    render(<StreakCardBody streak={makeStreak({ current, litToday })} />);
    expect(screen.getByText(hint)).toBeInTheDocument();
    expect(screen.getByText("day streak").parentElement).toHaveTextContent(
      `${current}day streak`,
    );
  });

  it("follows the store when it holds a newer streak", () => {
    useStreakStore.setState({ streak: makeStreak({ current: 9 }) });
    render(<StreakCardBody streak={makeStreak({ current: 3 })} />);
    expect(
      screen.getByText("Finish a lesson today to make it 10."),
    ).toBeInTheDocument();
  });
});
