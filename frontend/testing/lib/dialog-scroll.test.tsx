import fs from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

// ODY-982: the close button must not live inside the scrolling area.

const scroller = (el: HTMLElement) =>
  el.querySelector("[data-dialog-body], [data-sheet-body]");

describe.each([
  [
    "DialogContent",
    (props: object) => (
      <Dialog open>
        <DialogContent {...props}>
          <DialogTitle>Title</DialogTitle>
          <p>Body</p>
        </DialogContent>
      </Dialog>
    ),
  ],
  [
    "SheetContent",
    (props: object) => (
      <Sheet open>
        <SheetContent {...props}>
          <SheetTitle>Title</SheetTitle>
          <p>Body</p>
        </SheetContent>
      </Sheet>
    ),
  ],
])("%s", (_name, renderIt) => {
  it("scrolls its children in a wrapper that does not contain the close", () => {
    render(renderIt({}));
    const dialog = screen.getByRole("dialog");
    const body = scroller(dialog)!;
    expect(body).toHaveClass("overflow-y-auto");
    expect(body).toHaveTextContent("Body");
    expect(body).not.toContainElement(
      screen.getByRole("button", { name: "Close" }),
    );
    expect(dialog).not.toHaveClass("overflow-y-auto");
  });
});

describe("DialogContent", () => {
  it("applies closeClassName and bodyClassName", () => {
    render(
      <Dialog open>
        <DialogContent closeClassName="text-red-500" bodyClassName="pr-2">
          <DialogTitle>Title</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole("button", { name: "Close" })).toHaveClass(
      "text-red-500",
    );
    expect(scroller(screen.getByRole("dialog"))).toHaveClass("pr-2");
  });

  it.each(["overflow-hidden", "overflow-clip"])(
    "leaves children alone when the caller passes %s",
    (overflow) => {
      render(
        <Dialog open>
          <DialogContent className={`p-0 ${overflow}`}>
            <DialogTitle>Title</DialogTitle>
          </DialogContent>
        </Dialog>,
      );
      expect(scroller(screen.getByRole("dialog"))).toBeNull();
    },
  );
});

describe("ResponsiveDialog", () => {
  it("keeps the drag handle inside the scroll area's 4px padding", () => {
    render(
      <ResponsiveDialog open onOpenChange={() => {}} title="T">
        <p>Body</p>
      </ResponsiveDialog>,
    );
    const handle = screen
      .getByRole("dialog")
      .querySelector("[data-dialog-body] > [aria-hidden]");
    expect(handle).toHaveClass("-mt-1");
  });
});

describe("callers", () => {
  const root = path.resolve(__dirname, "../..");
  const files = (["components", "app"] as const).flatMap((top) =>
    (fs.readdirSync(path.join(root, top), { recursive: true }) as string[])
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => path.join(top, f)),
  );

  it("no DialogContent or SheetContent adds a second scroll area", () => {
    const hits = files.filter((rel) => {
      const src = fs.readFileSync(path.join(root, rel), "utf-8");
      return /<(Dialog|Sheet)Content[^>]*className="[^"]*overflow-y-(auto|scroll)/.test(
        src,
      );
    });
    expect(hits).toEqual([]);
  });
});
