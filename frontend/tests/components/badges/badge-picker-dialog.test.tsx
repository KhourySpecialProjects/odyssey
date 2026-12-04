import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BadgePickerDialog } from "@/components/badges/badge-picker-dialog";
import { useBadgeGate, type BadgeGateState } from "@/hooks/use-badge-gate";
import { generateBadgeOptions } from "@/lib/actions/badge-options";
import { pickDropletBadge } from "@/lib/actions/droplet-badge";
import { BADGE_ERROR_COPY } from "@/lib/badges/options";

jest.mock("@/lib/actions/badge-options", () => ({
  generateBadgeOptions: jest.fn(),
}));
jest.mock("@/lib/actions/droplet-badge", () => ({
  pickDropletBadge: jest.fn(),
}));

const generate = jest.mocked(generateBadgeOptions);
const pick = jest.mocked(pickDropletBadge);
const options = [1, 2, 3].map((id) => ({
  id,
  title: `Title ${id}`,
  emblemSvg: "<svg/>",
}));
const picked = { ok: true, error: null, data: {} } as never;

describe("BadgePickerDialog", () => {
  const onDone = jest.fn();
  const onCancel = jest.fn();
  const renderDialog = () =>
    render(
      <BadgePickerDialog
        open
        dropletId={7}
        name="Loops in Python"
        badgeDropletId={9}
        onDone={onDone}
        onCancel={onCancel}
      />,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    generate.mockResolvedValue({ ok: true, options });
  });

  it("announces loading, then offers 3 options as a radio group", async () => {
    renderDialog();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Designing your badges…",
    );
    expect(await screen.findAllByRole("radio")).toHaveLength(3);
    expect(
      screen.getByRole("radio", { name: "Option 2: Loops in Python" }),
    ).toBeVisible();
    expect(generate).toHaveBeenCalledWith(9, undefined);
  });

  it("saves the pick against the draft, then continues", async () => {
    pick.mockResolvedValue(picked);
    renderDialog();
    const pickButton = await screen.findByRole("button", { name: "Pick" });
    expect(pickButton).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: /Option 3/ }));
    await userEvent.click(pickButton);
    expect(pick).toHaveBeenCalledWith(7, 3);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("asks for a new set with New options", async () => {
    renderDialog();
    await userEvent.click(
      await screen.findByRole("button", { name: "New options" }),
    );
    expect(generate).toHaveBeenLastCalledWith(9, { regenerate: true });
  });

  it("shows the error copy and lets the creator continue without a badge", async () => {
    generate.mockResolvedValue({ ok: false, error: "unavailable" });
    renderDialog();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      BADGE_ERROR_COPY.unavailable,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Continue without a badge" }),
    );
    expect(onDone).toHaveBeenCalled();
  });

  it("shows the droplet's current name, not the stored title, on each ribbon", async () => {
    renderDialog();
    await screen.findAllByRole("radio");
    expect(screen.queryByText("Title 1")).toBeNull();
    expect(screen.getAllByText("Loops in Python")).toHaveLength(3);
  });

  it.each(["generate", "pick"])(
    "lets the creator leave or continue when %s rejects",
    async (step) => {
      const failure = new Error("Failed to find Server Action");
      if (step === "generate") generate.mockRejectedValue(failure);
      else pick.mockRejectedValue(failure);
      renderDialog();
      if (step === "pick") {
        await userEvent.click(
          await screen.findByRole("radio", { name: /Option 1/ }),
        );
        await userEvent.click(screen.getByRole("button", { name: "Pick" }));
      }
      expect(await screen.findByRole("alert")).toHaveTextContent(
        BADGE_ERROR_COPY.unavailable,
      );
      expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
      await userEvent.click(
        screen.getByRole("button", { name: "Continue without a badge" }),
      );
      expect(onDone).toHaveBeenCalled();
    },
  );

  it.each([
    ["generate", "already_picked"],
    ["pick", "already_picked"],
  ])("continues straight away when %s says %s", async (step) => {
    if (step === "generate") {
      generate.mockResolvedValue({ ok: false, error: "already_picked" });
    } else {
      pick.mockResolvedValue({
        ok: false,
        error: "already_picked",
        data: null,
      });
    }
    renderDialog();
    if (step === "pick") {
      await userEvent.click(
        await screen.findByRole("radio", { name: /Option 1/ }),
      );
      await userEvent.click(screen.getByRole("button", { name: "Pick" }));
    }
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("cancel aborts", async () => {
    renderDialog();
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );
    expect(onCancel).toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe("useBadgeGate", () => {
  const action = jest.fn();
  function Harness({ gate }: { gate?: BadgeGateState }) {
    const { run, dialog } = useBadgeGate(
      { id: 7, name: "Loops in Python" },
      gate,
    );
    return (
      <>
        <button onClick={() => run(action)}>Submit</button>
        {dialog}
      </>
    );
  }

  beforeEach(() => {
    jest.clearAllMocks();
    generate.mockResolvedValue({ ok: true, options });
    pick.mockResolvedValue(picked);
  });

  it.each([
    ["no gate", undefined],
    ["flag off", { enabled: false, hasBadge: false }],
    ["badge already picked", { enabled: true, hasBadge: true }],
  ])("runs the action at once: %s", async (_name, gate) => {
    render(<Harness gate={gate} />);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(action).toHaveBeenCalledTimes(1);
    expect(generate).not.toHaveBeenCalled();
  });

  it("waits for the pick before running the action", async () => {
    render(<Harness gate={{ enabled: true, hasBadge: false }} />);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await userEvent.click(
      await screen.findByRole("radio", { name: /Option 1/ }),
    );
    expect(action).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Pick" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  it("drops the action on cancel", async () => {
    render(<Harness gate={{ enabled: true, hasBadge: false }} />);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );
    expect(action).not.toHaveBeenCalled();
  });
});
