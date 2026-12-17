import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { ActivityRecommendations } from "@/components/recommendations/activity-recommendations";
import { dismissRecommendation } from "@/lib/requests/recommendations";
import { recommendation } from "@/testing/mocks/recommendations";

jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));
jest.mock("@/lib/requests/recommendations", () => ({
  dismissRecommendation: jest.fn(),
}));

const mockedDismiss = jest.mocked(dismissRecommendation);
const picks = Array.from({ length: 12 }, (_, i) => i + 1).map((id) =>
  recommendation({ id }),
);
const titles = () =>
  screen.getAllByRole("link").map((link) => link.textContent);

beforeEach(() => jest.clearAllMocks());

describe("ActivityRecommendations", () => {
  it("shows 6 of 12 picks, and Refresh shows the next 6 and wraps", async () => {
    render(<ActivityRecommendations initialPicks={picks} />);
    expect(titles()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Droplet ${n}`));

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(titles()).toEqual([7, 8, 9, 10, 11, 12].map((n) => `Droplet ${n}`));

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(titles()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Droplet ${n}`));
  });

  it("keeps an empty live region until Refresh, then announces once", async () => {
    const nine = picks.slice(0, 9);
    const { container } = render(
      <ActivityRecommendations initialPicks={nine} />,
    );
    const region = () => container.querySelector('[aria-live="polite"]')!;
    expect(region()).toBeEmptyDOMElement();

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(titles()).toEqual([7, 8, 9, 1, 2, 3].map((n) => `Droplet ${n}`));
    expect(region()).toHaveTextContent("Showing the next 6 picks");

    mockedDismiss.mockResolvedValue({ ok: true, error: null, data: null });
    await userEvent.click(
      screen.getByRole("button", { name: "Not interested in Droplet 8" }),
    );
    expect(region()).toHaveTextContent("Showing the next 6 picks");
  });

  it("has no live region once picks fit on one page", () => {
    const { container } = render(
      <ActivityRecommendations initialPicks={picks.slice(0, 6)} />,
    );
    expect(container.querySelector("[aria-live]")).toBeNull();
  });

  it("removes a dismissed pick at once, fills its place and saves it", async () => {
    mockedDismiss.mockResolvedValue({ ok: true, error: null, data: null });
    render(<ActivityRecommendations initialPicks={picks} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Not interested in Droplet 2" }),
    );
    expect(titles()).toEqual([1, 3, 4, 5, 6, 7].map((n) => `Droplet ${n}`));
    expect(mockedDismiss).toHaveBeenCalledWith(2);
  });

  it("puts the pick back and says so when saving fails", async () => {
    mockedDismiss.mockResolvedValue({
      ok: false,
      error: "Couldn't dismiss that droplet.",
      data: null,
    });
    render(<ActivityRecommendations initialPicks={picks} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Not interested in Droplet 2" }),
    );
    expect(await screen.findByText("Droplet 2")).toBeInTheDocument();
    expect(titles()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Droplet ${n}`));
    expect(toast.error).toHaveBeenCalled();
  });

  it("shows an Explore link when empty, and no Refresh with 6 or fewer", () => {
    const { rerender } = render(<ActivityRecommendations initialPicks={[]} />);
    expect(screen.getByRole("link", { name: /explore/i })).toHaveAttribute(
      "href",
      "/explore",
    );

    rerender(<ActivityRecommendations initialPicks={picks.slice(0, 6)} />);
    expect(
      screen.queryByRole("button", { name: "Refresh" }),
    ).not.toBeInTheDocument();
  });
});
