import * as React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

function Harness({
  onConfirm,
  destructive,
  children,
}: {
  onConfirm: () => void | Promise<void>;
  destructive?: boolean;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(true);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="Delete it?"
      description="This cannot be undone."
      confirmLabel="Delete"
      destructive={destructive}
      onConfirm={onConfirm}
    >
      {children}
    </ConfirmDialog>
  );
}

describe("ConfirmDialog", () => {
  it("renders children and still focuses Cancel", async () => {
    render(
      <Harness onConfirm={jest.fn()}>
        <p>Extra detail</p>
      </Harness>,
    );
    expect(await screen.findByText("Extra detail")).toBeVisible();
    const cancel = screen.getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
  });

  it("focuses Cancel on open", async () => {
    render(<Harness onConfirm={jest.fn()} />);
    const cancel = await screen.findByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
  });

  it("closes on Esc without confirming", async () => {
    const onConfirm = jest.fn();
    render(<Harness onConfirm={onConfirm} />);
    await screen.findByRole("alertdialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("closes on Cancel without confirming", async () => {
    const onConfirm = jest.fn();
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("closes after a sync confirm", async () => {
    const onConfirm = jest.fn();
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("shows loading until an async confirm resolves, then closes", async () => {
    let resolve!: () => void;
    const onConfirm = jest.fn(() => new Promise<void>((r) => (resolve = r)));
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    const busy = await screen.findByRole("button", { name: /working/i });
    expect(busy).toBeDisabled();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await act(async () => resolve());
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("stays open when the async confirm rejects", async () => {
    let reject!: (e: Error) => void;
    const onConfirm = jest.fn(
      () => new Promise<void>((_, rej) => (reject = rej)),
    );
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    await screen.findByRole("button", { name: /working/i });
    await act(async () => reject(new Error("nope")));
    const again = await screen.findByRole("button", { name: "Delete" });
    await waitFor(() => expect(again).toBeEnabled());
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it.each([
    ["Cancel", async () => userEvent.click(await screen.findByText("Cancel"))],
    ["Esc", async () => userEvent.keyboard("{Escape}")],
  ])("returns focus to the opener after %s", async (_name, dismiss) => {
    function Opener() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open it</button>
          <ConfirmDialog
            open={open}
            onOpenChange={setOpen}
            title="Delete it?"
            confirmLabel="Delete"
            onConfirm={jest.fn()}
          />
        </>
      );
    }
    render(<Opener />);
    const opener = screen.getByText("Open it");
    await userEvent.click(opener);
    await screen.findByRole("alertdialog");
    await dismiss();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("styles the confirm button as destructive when asked", async () => {
    render(<Harness onConfirm={jest.fn()} destructive />);
    const btn = await screen.findByRole("button", { name: "Delete" });
    for (const c of buttonVariants({ variant: "destructive" }).split(" ")) {
      expect(btn).toHaveClass(c);
    }
  });
});
