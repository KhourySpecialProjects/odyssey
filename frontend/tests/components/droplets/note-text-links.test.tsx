import { act, render } from "@testing-library/react";
import { NoteTextLinks } from "@/components/droplets/lessons/note-taking/note-text-links";
import { useNoteLinkStore } from "@/stores/note-link-store";

jest.mock("@/components/droplets/lessons/note-taking/lesson-notes", () => ({
  useLessonNotes: () => ({
    notes: [{ id: 1, highlight: { id: 3 } }],
    pendingIds: [],
  }),
}));

const piece = (id: number) =>
  `<span class="lesson-highlight" data-highlight-id="${id}">t</span>`;

describe("NoteTextLinks", () => {
  beforeEach(() => {
    useNoteLinkStore.setState({ lit: null });
    document.body.innerHTML = `<div class="lesson-wrapper">
      <p id="a">${piece(3)}${piece(3)}</p><p id="b">${piece(4)}</p>
      <div data-lesson-block="2" id="code"><div class="cm-content">${piece(5)}</div></div>
    </div>`;
  });

  const lit = (highlightId: number | null) =>
    act(() =>
      useNoteLinkStore
        .getState()
        .setLit(highlightId ? { highlightId, from: "note" } : null),
    );

  it("rings only the pieces of the lit highlight, and removes it after", () => {
    render(<NoteTextLinks />);
    lit(3);
    expect(document.querySelectorAll(".lesson-mark--lit")).toHaveLength(2);
    expect(document.querySelector("#b .lesson-mark--lit")).toBeNull();
    lit(null);
    expect(document.querySelector(".lesson-mark--lit")).toBeNull();
  });

  it("outlines the block, not the text, for a code-block piece", () => {
    render(<NoteTextLinks />);
    lit(5);
    expect(document.querySelector(".lesson-mark--lit")).toBeNull();
    expect(document.querySelector("#code > div[aria-hidden]")).not.toBeNull();
    lit(null);
    expect(document.querySelector("#code > div[aria-hidden]")).toBeNull();
  });

  it("publishes the ids notes link to", () => {
    render(<NoteTextLinks />);
    expect([...useNoteLinkStore.getState().linkedIds]).toEqual([3]);
  });
});
