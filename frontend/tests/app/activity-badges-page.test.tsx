import { render, screen } from "@testing-library/react";
import BadgesPage from "@/app/(general)/activity/badges/page";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import { getCurrentUser } from "@/lib/auth/session";
import { getPickedBadges } from "@/lib/requests/droplet-badge";
import { fetchAllPages } from "@/lib/strapi-pagination";

jest.mock("next/navigation", () => ({ notFound: jest.fn(() => "not-found") }));
jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/auth/current-user-id", () => ({
  getAuthorizedUserId: jest.fn(),
}));
jest.mock("@/lib/strapi-pagination", () => ({ fetchAllPages: jest.fn() }));
jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));

const finished = (id: number, date: string) => ({
  id: id * 10,
  isComplete: true,
  completionDate: date,
  droplet: { id, name: `Droplet ${id}`, slug: `d-${id}` },
});
const badge = (dropletId: number) => ({
  dropletId,
  title: `Badge ${dropletId}`,
  emblemSvg: "<svg/>",
});
const show = async () => render(await BadgesPage());

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (getCurrentUser as jest.Mock).mockResolvedValue({ id: 7, email: "a@b.edu" });
  (getAuthorizedUserId as jest.Mock).mockResolvedValue(7);
  (getPickedBadges as jest.Mock).mockResolvedValue({ ok: true, data: [] });
});

it("lists badges newest first with name, date and a droplet link", async () => {
  (fetchAllPages as jest.Mock).mockResolvedValue([
    finished(1, "2026-01-05T12:00:00.000Z"),
    finished(2, "2026-03-09T12:00:00.000Z"),
  ]);
  (getPickedBadges as jest.Mock).mockResolvedValue({
    ok: true,
    data: [badge(1), badge(2)],
  });
  await show();
  expect(screen.getByText("2 badges")).toBeInTheDocument();
  const links = screen.getAllByRole("link");
  expect(links.map((l) => l.getAttribute("href"))).toEqual([
    "/d/d-2",
    "/d/d-1",
  ]);
  expect(links[0]).toHaveTextContent("Droplet 2");
  expect(links[0]).toHaveTextContent("Mar 9, 2026");
});

it("says '1 badge' for one", async () => {
  (fetchAllPages as jest.Mock).mockResolvedValue([finished(1, "2026-01-05")]);
  (getPickedBadges as jest.Mock).mockResolvedValue({
    ok: true,
    data: [badge(1)],
  });
  await show();
  expect(screen.getByText("1 badge")).toBeInTheDocument();
});

it.each([
  ["no enrollments", [], []],
  ["a finished droplet with no badge", [finished(1, "2026-01-05")], []],
  [
    "an unfinished enrollment",
    [{ ...finished(1, "2026-01-05"), isComplete: false }],
    [badge(1)],
  ],
])("shows the empty state for %s", async (_label, rows, badges) => {
  (fetchAllPages as jest.Mock).mockResolvedValue(rows);
  (getPickedBadges as jest.Mock).mockResolvedValue({
    ok: true,
    data: badges,
  });
  await show();
  expect(
    screen.getByText(/Finish a droplet to earn your first badge/),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /explore/i })).toHaveAttribute(
    "href",
    "/explore",
  );
  if (!rows.length) expect(getPickedBadges).not.toHaveBeenCalled();
});

it("reads badges 100 droplets at a time", async () => {
  const rows = Array.from({ length: 150 }, (_, i) =>
    finished(i + 1, "2026-01-05"),
  );
  (fetchAllPages as jest.Mock).mockResolvedValue(rows);
  await show();
  expect(
    (getPickedBadges as jest.Mock).mock.calls.map(([ids]) => ids.length),
  ).toEqual([100, 50]);
});

it("shows a note, not the empty state, and logs only the error name", async () => {
  (fetchAllPages as jest.Mock).mockResolvedValue([finished(1, "2026-01-05")]);
  (getPickedBadges as jest.Mock).mockResolvedValue({
    ok: false,
    error: "failed",
  });
  await show();
  expect(screen.getByText("Badges couldn't load")).toBeInTheDocument();
  expect(screen.queryByText(/first badge/)).not.toBeInTheDocument();
  expect(console.error).toHaveBeenCalledWith(
    "Badges tab read failed:",
    "failed",
  );
});

it("reads only the signed-in student's enrollments", async () => {
  (fetchAllPages as jest.Mock).mockResolvedValue([]);
  await show();
  expect(
    JSON.stringify((fetchAllPages as jest.Mock).mock.calls[0][1].urlParams),
  ).toContain('"id":{"$eq":7}');
});
