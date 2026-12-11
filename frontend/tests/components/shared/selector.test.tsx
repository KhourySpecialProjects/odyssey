import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminSelector } from "@/components/shared/selector";

describe("AdminSelector", () => {
  const content = {
    "Tab 1": <div>Content 1</div>,
    "Tab 2": <div>Content 2</div>,
    "Tab 3": <div>Content 3</div>,
  };

  it("renders a tab per key, in order", () => {
    render(<AdminSelector content={content} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Tab 1", "Tab 2", "Tab 3"]);
  });

  it("selects the first tab and shows only its content", () => {
    render(<AdminSelector content={content} />);
    expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Content 1")).toBeInTheDocument();
    expect(screen.queryByText("Content 2")).not.toBeInTheDocument();
  });

  it("switches content on click and unmounts the previous panel", async () => {
    const user = userEvent.setup();
    render(<AdminSelector content={content} />);
    await user.click(screen.getByRole("tab", { name: "Tab 3" }));
    expect(screen.getByText("Content 3")).toBeInTheDocument();
    expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Tab 3" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("supports arrow-key navigation", async () => {
    const user = userEvent.setup();
    render(<AdminSelector content={content} />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("Content 2")).toBeInTheDocument();
  });

  it("renders complex nodes and tab names with special characters", async () => {
    const user = userEvent.setup();
    render(
      <AdminSelector
        content={{
          "Tab & #1": (
            <div>
              <h1>Title</h1>
              <button>Action</button>
            </div>
          ),
          "Tab With Spaces": <div>Spaced</div>,
        }}
      />,
    );
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Tab With Spaces" }));
    expect(screen.getByText("Spaced")).toBeInTheDocument();
  });

  it("handles an empty content object and null content", () => {
    const { unmount } = render(<AdminSelector content={{}} />);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    unmount();
    render(<AdminSelector content={{ "Null Tab": null }} />);
    expect(screen.getByRole("tab", { name: "Null Tab" })).toBeInTheDocument();
  });

  it("keeps multiple instances independent", async () => {
    const user = userEvent.setup();
    render(
      <>
        <AdminSelector
          content={{ A1: <div>A1 body</div>, A2: <div>A2 body</div> }}
        />
        <AdminSelector
          content={{ B1: <div>B1 body</div>, B2: <div>B2 body</div> }}
        />
      </>,
    );
    await user.click(screen.getByRole("tab", { name: "A2" }));
    expect(screen.getByText("A2 body")).toBeInTheDocument();
    expect(screen.getByText("B1 body")).toBeInTheDocument();
  });
});
