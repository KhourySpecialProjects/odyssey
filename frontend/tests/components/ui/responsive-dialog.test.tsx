import * as React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { expectSingleCloseButton } from "@/testing/helpers/dialog";

function Harness({
  returnRef,
  removeOpener,
}: {
  returnRef?: React.RefObject<HTMLElement | null>;
  removeOpener?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [showOpener, setShowOpener] = React.useState(true);
  return (
    <>
      {showOpener && <button onClick={() => setOpen(true)}>Open it</button>}
      <button ref={returnRef as React.Ref<HTMLButtonElement>}>Fallback</button>
      <ResponsiveDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o && removeOpener) setShowOpener(false);
        }}
        title="Edit thing"
        description="Change the thing"
        footer={<button>Save</button>}
        returnFocusRef={returnRef}
      >
        <p>Body</p>
      </ResponsiveDialog>
    </>
  );
}

describe("ResponsiveDialog", () => {
  it("labels the dialog by title and description", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByText("Open it"));
    const dialog = await screen.findByRole("dialog", { name: "Edit thing" });
    expect(dialog).toHaveAccessibleDescription("Change the thing");
    expect(screen.getByText("Save")).toBeInTheDocument();
  });

  it("has the bottom-sheet classes and a phone-only handle", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByText("Open it"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.className).toContain("max-md:bottom-0");
    expect(dialog.className).toContain("max-md:rounded-t-2xl");
    // Reset the desktop diagonal slide and zoom on phones.
    expect(dialog.className).toContain(
      "max-md:data-[state=open]:slide-in-from-left-0",
    );
    expect(dialog.className).toContain("max-md:data-[state=open]:zoom-in-100");
    expect(dialog.querySelector(".md\\:hidden")).not.toBeNull();
  });

  it("renders exactly one close button", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByText("Open it"));
    expectSingleCloseButton(await screen.findByRole("dialog"));
  });

  it("closes on Esc and returns focus to the opener", async () => {
    render(<Harness />);
    const opener = screen.getByText("Open it");
    await userEvent.click(opener);
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(opener).toHaveFocus();
  });

  it("focuses returnFocusRef when the opener was removed", async () => {
    const ref = React.createRef<HTMLElement>();
    render(<Harness returnRef={ref} removeOpener />);
    await userEvent.click(screen.getByText("Open it"));
    await screen.findByRole("dialog");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Fallback")).toHaveFocus();
  });
});
