import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EnrollButton } from "@/components/droplets/enroll-button";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createEnrollment, deleteEnrollment } from "@/lib/requests/enrollment";
import { downloadDropletMarkdown } from "@/lib/droplet-markdown";
import { getResumeTarget } from "@/lib/droplet-resume";

jest.mock("@/lib/requests/enrollment", () => ({
  createEnrollment: jest.fn(),
  deleteEnrollment: jest.fn(),
}));

jest.mock("@/lib/droplet-markdown", () => ({
  downloadDropletMarkdown: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), promise: jest.fn() },
}));

jest.mock("posthog-js", () => ({
  __esModule: true,
  default: { init: jest.fn(), identify: jest.fn(), capture: jest.fn() },
}));

const lessons = [1, 2, 3].map((n) => ({
  id: n,
  slug: `lesson-${n}`,
  name: `Lesson title ${n}`,
  orderIndex: n,
}));
const droplet = {
  id: 1,
  name: "Test Droplet",
  slug: "test-droplet",
  lessons,
} as any;

function renderButton(
  props: {
    isEnrolled?: boolean;
    done?: number[];
    lessons?: typeof lessons;
  } = {},
) {
  const { isEnrolled, done = [], lessons: l = lessons } = props;
  return render(
    <EnrollButton
      droplet={{ ...droplet, lessons: l }}
      isEnrolled={isEnrolled}
      target={getResumeTarget(l, done)}
    />,
  );
}

async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "More actions" }));
}

describe("EnrollButton", () => {
  const mockRouter = { push: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (downloadDropletMarkdown as jest.Mock).mockResolvedValue(undefined);
  });

  describe("main button", () => {
    it.each([
      ["nothing started", [], "Start lesson 1", "lesson-1", "Lesson title 1"],
      ["one lesson done", [1], "Resume lesson 2", "lesson-2", "Lesson title 2"],
      ["all done", [1, 2, 3], "Review lessons", "lesson-1", "Lesson title 1"],
    ])(
      "enrolled, %s: label, link and caption",
      (_n, done, label, slug, caption) => {
        renderButton({ isEnrolled: true, done });
        expect(screen.getByRole("link", { name: label })).toHaveAttribute(
          "href",
          `/d/test-droplet/${slug}`,
        );
        expect(screen.getByText(caption)).toBeInTheDocument();
      },
    );

    it("shows progress once, as 'n of m lessons', when enrolled", () => {
      renderButton({ isEnrolled: true, done: [1] });
      expect(screen.getAllByText(/lessons$/)).toHaveLength(1);
      expect(screen.getByText("1 of 3 lessons")).toBeInTheDocument();
    });

    it("hides progress when not enrolled", () => {
      renderButton();
      expect(screen.queryByText(/of 3 lessons/)).not.toBeInTheDocument();
    });

    it("renders nothing without lessons", () => {
      const { container } = renderButton({ lessons: [] });
      expect(container.firstChild).toBeNull();
    });
  });

  describe("enrolling", () => {
    it("enrolls, toasts and opens lesson 1", async () => {
      (createEnrollment as jest.Mock).mockResolvedValue({ ok: true });
      renderButton();
      fireEvent.click(screen.getByRole("button", { name: "Start lesson 1" }));

      await waitFor(() =>
        expect(mockRouter.push).toHaveBeenCalledWith(
          "/d/test-droplet/lesson-1",
        ),
      );
      expect(createEnrollment).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith(
        "You are now enrolled in Test Droplet!",
      );
    });

    it("toasts an error when enrolling fails", async () => {
      (createEnrollment as jest.Mock).mockResolvedValue({ ok: false });
      renderButton();
      fireEvent.click(screen.getByRole("button", { name: "Start lesson 1" }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Uh oh! Something went wrong.",
        ),
      );
      expect(mockRouter.push).not.toHaveBeenCalled();
    });
  });

  describe("… menu", () => {
    it.each([[false], [true]])(
      "Download as Markdown downloads this droplet (enrolled: %s)",
      async (isEnrolled) => {
        renderButton({ isEnrolled });
        await openMenu();
        await userEvent.click(
          screen.getByRole("menuitem", { name: "Download as Markdown" }),
        );
        expect(downloadDropletMarkdown).toHaveBeenCalledWith("test-droplet");
      },
    );

    it("toasts when the download fails", async () => {
      (downloadDropletMarkdown as jest.Mock).mockRejectedValue(new Error("x"));
      jest.spyOn(console, "error").mockImplementation(() => {});
      renderButton();
      await openMenu();
      await userEvent.click(
        screen.getByRole("menuitem", { name: "Download as Markdown" }),
      );
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Failed to export Markdown. Please try again.",
        ),
      );
    });

    it("hides Unenroll when not enrolled", async () => {
      renderButton();
      await openMenu();
      expect(
        screen.queryByRole("menuitem", { name: "Unenroll" }),
      ).not.toBeInTheDocument();
    });

    it("unenrolls from the menu", async () => {
      (deleteEnrollment as jest.Mock).mockResolvedValue({ ok: true });
      renderButton({ isEnrolled: true });
      await openMenu();
      await userEvent.click(screen.getByRole("menuitem", { name: "Unenroll" }));

      expect(deleteEnrollment).toHaveBeenCalledWith({
        droplet: 1,
        viewedLessons: [],
      });
      const { success } = (toast.promise as jest.Mock).mock.calls[0][1];
      expect(success()).toBe("You are now unenrolled from Test Droplet!");
    });
  });
});
