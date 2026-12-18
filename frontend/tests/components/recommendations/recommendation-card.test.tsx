import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecommendationCard } from "@/components/recommendations/recommendation-card";
import { recommendation } from "@/testing/mocks/recommendations";

describe("RecommendationCard", () => {
  it("shows the reason, a title link, the meta and the cover", () => {
    render(
      <ul>
        <RecommendationCard
          recommendation={recommendation(
            { id: 4, lessons: [{ id: 1 }, { id: 2 }], difficulty: "beginner" },
            { reason: "Because you finished X" },
          )}
        />
      </ul>,
    );
    expect(screen.getByText("Because you finished X")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Droplet 4" })).toHaveAttribute(
      "href",
      "/d/d-4",
    );
    expect(screen.getByText("2 lessons · Beginner")).toBeInTheDocument();
    expect(screen.getByTestId("card-cover")).toBeInTheDocument();
  });

  it("calls onDismiss with the droplet id, and hides the button without it", async () => {
    const onDismiss = jest.fn();
    const { rerender } = render(
      <ul>
        <RecommendationCard
          recommendation={recommendation({ id: 4 })}
          onDismiss={onDismiss}
        />
      </ul>,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Not interested in Droplet 4" }),
    );
    expect(onDismiss).toHaveBeenCalledWith(4);

    rerender(
      <ul>
        <RecommendationCard recommendation={recommendation({ id: 4 })} />
      </ul>,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
