import { render, screen } from "@testing-library/react";
import { DateTime } from "luxon";
import { DueSoonList } from "@/components/home/due-soon-card";

const item = (id: string, tone: "soon" | "default") => ({
  id,
  title: `Item ${id}`,
  href: `/d/${id}`,
  groupName: "CS 101",
  dueDate: DateTime.fromISO("2026-12-18T12:00:00"),
  tone,
});

describe("DueSoonList", () => {
  it("lists items with group and date, amber only when soon", () => {
    render(<DueSoonList items={[item("a", "soon"), item("b", "default")]} />);
    expect(screen.getByRole("link", { name: "Item a" })).toHaveAttribute(
      "href",
      "/d/a",
    );
    const dates = screen.getAllByText("Dec 18, 2026");
    expect(dates[0]).toHaveClass("text-warning");
    expect(dates[1]).not.toHaveClass("text-warning");
    expect(screen.getAllByText("CS 101")).toHaveLength(2);
  });

  it("shows the empty copy", () => {
    render(<DueSoonList items={[]} />);
    expect(screen.getByText(/No due dates/)).toBeInTheDocument();
  });
});
