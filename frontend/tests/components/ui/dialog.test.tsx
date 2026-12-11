import { render, screen, fireEvent, act } from "@testing-library/react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

describe("Dialog", () => {
  const TestDialog = () => (
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Test Title</DialogTitle>
          <DialogDescription>Test Description</DialogDescription>
        </DialogHeader>
        <div>Content</div>
        <DialogFooter>Footer</DialogFooter>
      </DialogContent>
    </Dialog>
  );

  it("renders trigger button", () => {
    render(<TestDialog />);
    expect(screen.getByText("Open")).toBeInTheDocument();
  });

  it("shows dialog content when triggered", () => {
    render(<TestDialog />);
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getByText("Test Title")).toBeInTheDocument();
    expect(screen.getByText("Test Description")).toBeInTheDocument();
  });

  it("applies correct styling to content", () => {
    render(<TestDialog />);
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getByRole("dialog")).toHaveClass("fixed", "z-50");
  });

  describe("closeClassName", () => {
    const StyledCloseDialog = () => (
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent closeClassName="top-7 right-7">
          <DialogTitle>Test Title</DialogTitle>
          <DialogDescription>Test Description</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    it("merges onto the built-in close, replacing conflicting classes", () => {
      render(<StyledCloseDialog />);
      fireEvent.click(screen.getByText("Open"));
      const close = screen.getByRole("button", { name: "Close" });
      expect(close).toHaveClass("top-7", "right-7");
      expect(close).not.toHaveClass("top-4");
    });

    it("still closes the dialog when clicked", () => {
      render(<StyledCloseDialog />);
      fireEvent.click(screen.getByText("Open"));
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("renders DialogDescription with custom className", () => {
    const { container } = render(
      <Dialog>
        <DialogDescription className="custom-class">
          Description text
        </DialogDescription>
      </Dialog>,
    );

    expect(container.firstChild).toHaveClass("custom-class");
    expect(container.firstChild).toHaveClass("text-slate-500");
    expect(container.firstChild).toHaveTextContent("Description text");
  });
});

describe("Dialog Components", () => {
  describe("DialogTitle and DialogDescription", () => {
    it("applies correct default classes to DialogTitle", () => {
      render(
        <Dialog>
          <DialogTitle className="test-class">Test Title</DialogTitle>
        </Dialog>,
      );

      const title = screen.getByText("Test Title");
      expect(title).toHaveClass(
        "text-lg",
        "font-semibold",
        "leading-none",
        "tracking-tight",
        "test-class",
      );
    });

    it("applies correct default classes to DialogDescription", () => {
      render(
        <Dialog>
          <DialogDescription className="test-class">
            Test Description
          </DialogDescription>
        </Dialog>,
      );

      const description = screen.getByText("Test Description");
      expect(description).toHaveClass(
        "text-sm",
        "text-slate-500",
        "dark:text-slate-400",
        "test-class",
      );
    });
  });
});

describe("DialogContent with toasts", () => {
  it("keeps the dialog open when a toast is clicked", async () => {
    const { Toaster } = await import("@/components/ui/sonner");
    const { toast } = await import("sonner");
    const onOpenChange = jest.fn();
    render(
      <>
        <Toaster />
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent>
            <DialogTitle>T</DialogTitle>
            <DialogDescription>D</DialogDescription>
          </DialogContent>
        </Dialog>
      </>,
    );
    act(() => {
      toast("Saved");
    });
    const text = await screen.findByText("Saved");
    expect(text.closest("[aria-hidden='true']")).toBeNull();
    text.setPointerCapture = jest.fn();
    fireEvent.pointerDown(text);
    fireEvent.click(text);
    expect(onOpenChange).not.toHaveBeenCalled();
    // Control: a pointer-down on any other outside element still dismisses.
    fireEvent.pointerDown(document.body);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
