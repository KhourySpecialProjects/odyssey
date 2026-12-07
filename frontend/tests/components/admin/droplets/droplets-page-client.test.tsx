import { render, screen, fireEvent, within } from "@testing-library/react";
import { DropletsPageClient } from "@/components/admin/droplets/droplets-page-client";
import type { Droplet } from "@/types";

jest.mock("next/dynamic", () => () => {
  const Stub = ({ open, droplet }: { open: boolean; droplet: Droplet }) =>
    open ? <div role="dialog">Analytics for {droplet.name}</div> : null;
  return Stub;
});
jest.mock("@/lib/requests/droplet", () => ({ updateDroplet: jest.fn() }));
jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));

const droplets = [
  {
    id: 1,
    name: "Intro to Git",
    slug: "intro-to-git",
    isHidden: false,
    type: "lesson",
    tags: [{ id: 1, name: "Git" }],
  },
] as unknown as Droplet[];

describe("DropletsPageClient mobile card", () => {
  it("opens Droplet Analytics from the phone card", () => {
    const { container } = render(<DropletsPageClient droplets={droplets} />);
    const card = Array.from(container.querySelectorAll("a")).find((a) =>
      a.textContent?.includes("Intro to Git"),
    )!.parentElement as HTMLElement;

    fireEvent.click(within(card).getByRole("button", { name: "analytics" }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Analytics for Intro to Git",
    );
  });

  it("keeps the analytics button outside the card link", () => {
    const { container } = render(<DropletsPageClient droplets={droplets} />);
    container
      .querySelectorAll("a")
      .forEach((a) => expect(a.querySelector("button")).toBeNull());
  });
});
