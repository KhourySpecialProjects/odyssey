import { render, screen, within } from "@testing-library/react";
import { MentorChatsPanel } from "@/components/home/mentor-chats-panel";
import { listMentorChats } from "@/lib/requests/mentor-chats";

jest.mock("@/lib/requests/mentor-chats", () => ({
  listMentorChats: jest.fn(),
}));

const chat = (n: number) => ({
  documentId: `chat${n}`,
  kind: "lesson" as const,
  title: `Chat ${n}`,
  lastMessageAt: new Date(Date.now() - 2 * 3600e3).toISOString(),
  lesson: { name: "Joins", slug: "joins" },
  droplet: { name: "SQL Basics", slug: "sql-basics" },
});
const show = async (href = "/d/sql/joins") =>
  render(await MentorChatsPanel({ askHref: href }));

beforeEach(() => jest.clearAllMocks());

describe("MentorChatsPanel", () => {
  it("lists the 5 newest of 7 and links See all and the Ask box", async () => {
    jest.mocked(listMentorChats).mockResolvedValue({
      ok: true,
      data: [1, 2, 3, 4, 5, 6, 7].map(chat),
    } as never);
    await show();
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(5);
    expect(screen.queryByText("Chat 6")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/home/mentor-chats",
    );
    expect(screen.getByRole("link", { name: "Open a lesson" })).toHaveAttribute(
      "href",
      "/d/sql/joins",
    );
  });

  it.each([
    ["no chats", { ok: true, data: [] }],
    ["a failed read", { ok: false, error: "failed" }],
  ])("shows only the Ask box for %s", async (_n, res) => {
    jest.mocked(listMentorChats).mockResolvedValue(res as never);
    await show("/explore");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open a lesson" })).toHaveAttribute(
      "href",
      "/explore",
    );
  });

  it("shows only the Ask box when the read throws", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.mocked(listMentorChats).mockRejectedValue(new Error("boom"));
    await show("/explore");
    expect(screen.getByText("Ask the Mentor")).toBeInTheDocument();
  });
});
