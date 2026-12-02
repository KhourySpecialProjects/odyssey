import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FacetFilter } from "@/components/explore/facet-filter";
import type { Facet } from "@/lib/explore-filters";

const facet = (overrides: Partial<Facet> = {}): Facet => ({
  name: "type",
  label: "Type",
  options: [
    { label: "Knowledge", value: "knowledge", count: 4 },
    { label: "Skill", value: "skill", count: 0 },
    { label: "Project", value: "project", count: 2 },
  ],
  ...overrides,
});

const open = async (
  props: { facet?: Facet; selected?: string[] } = {},
  onChange = jest.fn(),
) => {
  const user = userEvent.setup();
  render(
    <FacetFilter
      facet={props.facet ?? facet()}
      selected={props.selected ?? []}
      onChange={onChange}
    />,
  );
  await user.click(screen.getByRole("button", { name: /Type/ }));
  return { user, onChange };
};

describe("FacetFilter", () => {
  it("shows each option's result count and greys out the ones with none", async () => {
    await open();

    expect(screen.getByRole("option", { name: /Knowledge/ })).toHaveTextContent(
      "4",
    );
    const dead = screen.getByRole("option", { name: /Skill/ });
    expect(dead).toHaveAttribute("aria-disabled", "true");
  });

  it("does not choose a disabled option", async () => {
    const { user, onChange } = await open();
    await user.click(screen.getByRole("option", { name: /Skill/ }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("lets a chosen option with no results be unchosen", async () => {
    const { user, onChange } = await open({ selected: ["skill"] });
    const option = screen.getByRole("option", { name: /Skill/ });
    expect(option).not.toHaveAttribute("aria-disabled");
    await user.click(option);
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("moves with the arrow keys over enabled options and toggles with Space", async () => {
    const { user, onChange } = await open();
    expect(screen.getByRole("option", { name: /Knowledge/ })).toHaveFocus();

    await user.keyboard("{ArrowDown}");
    // Skipped the disabled "Skill"
    expect(screen.getByRole("option", { name: /Project/ })).toHaveFocus();

    await user.keyboard(" ");
    expect(onChange).toHaveBeenCalledWith(["project"]);

    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("option", { name: /Knowledge/ })).toHaveFocus();
  });

  it("marks chosen options and counts them on the button", async () => {
    await open({ selected: ["knowledge", "project"] });
    expect(screen.getByRole("button", { name: /Type/ })).toHaveTextContent("2");
    expect(screen.getByRole("option", { name: /Knowledge/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  describe("search box", () => {
    const options = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        label: `Tag ${i}`,
        value: `t${i}`,
        count: 1,
      }));

    it.each([
      [8, false],
      [9, true],
    ])("with %i options: search box is %s", async (n, shown) => {
      await open({ facet: facet({ options: options(n) }) });
      expect(!!screen.queryByRole("searchbox")).toBe(shown);
    });

    it("narrows the options as you type", async () => {
      const { user } = await open({ facet: facet({ options: options(9) }) });
      await user.type(screen.getByRole("searchbox"), "Tag 7");
      expect(screen.getAllByRole("option")).toHaveLength(1);
    });
  });

  it("shows a focus-area dot only for the focus area facet", async () => {
    const focus = facet({
      name: "focusArea",
      label: "Type",
      options: [{ label: "Technical", value: "technical", count: 1 }],
    });
    await open({ facet: focus });
    expect(
      screen
        .getByRole("option", { name: /Technical/ })
        .querySelector(".bg-fa-technical"),
    ).not.toBeNull();
  });
});
