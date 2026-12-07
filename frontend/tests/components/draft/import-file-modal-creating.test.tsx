import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ImportFileModal } from "@/components/draft/import-file-modal";
import { extractRawText } from "@/lib/import/import-orchestrator";
import { splitTextWithAI } from "@/lib/import/split-with-ai";
import { createLessonsFromImport } from "@/lib/import/create-lessons";

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <div>{children}</div>,
}));
jest.mock("@/lib/import/import-orchestrator", () => ({
  extractRawText: jest.fn(),
  sectionsToLessons: jest.fn(() => [{ title: "L1", blocks: [] }]),
  cleanSections: jest.fn((s: unknown) => s),
}));
jest.mock("@/lib/import/split-with-ai", () => ({ splitTextWithAI: jest.fn() }));
jest.mock("@/lib/import/create-lessons", () => ({
  createLessonsFromImport: jest.fn(),
}));
jest.mock("@/lib/import/expand-with-ai", () => ({
  expandLessonContent: jest.fn(),
}));
jest.mock("@/lib/import/custom-prompt-ai", () => ({
  customPromptAI: jest.fn(),
}));

const droplet = {
  id: 1,
  name: "D",
  slug: "d",
  lessons: [],
  difficulty: "beginner",
} as never;

async function openCreatingStep(onClose: jest.Mock, onAddLessons: jest.Mock) {
  const user = userEvent.setup();
  render(
    <ImportFileModal
      isOpen
      onClose={onClose}
      droplet={droplet}
      onAddLessons={onAddLessons}
    />,
  );
  const file = new File(["x"], "a.pdf", { type: "application/pdf" });
  await user.upload(document.getElementById("file-import-input")!, file);
  await user.click(screen.getByRole("button", { name: /extract/i }));
  await user.click(
    await screen.findByRole("button", { name: /create 1 lesson/i }),
  );
  await screen.findByText("Creating Lessons...");
  return user;
}

describe("ImportFileModal while creating lessons", () => {
  let finish: (v: unknown) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    (extractRawText as jest.Mock).mockResolvedValue({
      text: "t",
      fileType: "pdf",
      warnings: [],
      images: new Map(),
    });
    (splitTextWithAI as jest.Mock).mockResolvedValue({
      sections: [
        { id: "s1", title: "L1", markdownContent: "c", sourceInfo: "" },
      ],
      warnings: [],
    });
    (createLessonsFromImport as jest.Mock).mockReturnValue(
      new Promise((r) => {
        finish = r;
      }),
    );
  });

  it("ignores Escape and outside clicks and hides the X", async () => {
    const onClose = jest.fn();
    const user = await openCreatingStep(onClose, jest.fn());

    await user.keyboard("{Escape}");
    const overlay = document.querySelector("[data-state='open'].fixed.inset-0");
    expect(overlay).not.toBeNull();
    await user.click(overlay as Element);

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("Creating Lessons...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /close/i })).toHaveClass(
      "hidden",
    );
  });

  it("still closes when the import finishes", async () => {
    const onClose = jest.fn();
    const onAddLessons = jest.fn();
    await openCreatingStep(onClose, onAddLessons);

    await act(async () => {
      finish({ created: [{ id: 9 }], errors: [] });
    });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onAddLessons).toHaveBeenCalledWith([{ id: 9 }]);
  });

  it("returns to the preview step when creating throws", async () => {
    const onClose = jest.fn();
    let fail: (e: Error) => void = () => {};
    (createLessonsFromImport as jest.Mock).mockReturnValue(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    const user = await openCreatingStep(onClose, jest.fn());

    await act(async () => {
      fail(new Error("boom"));
    });

    await screen.findByText(/Preview Lessons/);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
