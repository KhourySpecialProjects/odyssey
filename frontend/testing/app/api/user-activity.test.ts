/** @jest-environment node */
// ODY-509: the user-activity route reads roles from Strapi through requireRole.
import { GET } from "@/app/api/user-activity/[userId]/route";
import { requireRole } from "@/lib/auth/require-role";
import { getUserActivity } from "@/lib/requests/user-activity";
import { AuthorizedUserRoleTitle } from "@/lib/globals";
import { authFixtures } from "@/testing/helpers/server-action-auth";
import type { NextRequest } from "next/server";

jest.mock("@/lib/auth/require-role", () => ({ requireRole: jest.fn() }));
jest.mock("@/lib/requests/user-activity", () => ({
  getUserActivity: jest.fn(),
}));

const call = (userId: string) =>
  GET({} as NextRequest, { params: Promise.resolve({ userId }) });

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getUserActivity).mockResolvedValue([] as never);
});

it.each([
  ["signed out", authFixtures.loggedOut(), 401],
  ["a non-admin", authFixtures.wrongRole(), 403],
])("answers %s with %i and reads no activity", async (_label, gate, status) => {
  jest.mocked(requireRole).mockResolvedValue(gate);

  expect((await call("1")).status).toBe(status);

  expect(requireRole).toHaveBeenCalledWith([AuthorizedUserRoleTitle.SysAdmin]);
  expect(getUserActivity).not.toHaveBeenCalled();
});

it("returns activity for a System Admin and 400 for a bad id", async () => {
  jest.mocked(requireRole).mockResolvedValue(authFixtures.admin());

  expect((await call("7")).status).toBe(200);
  expect(getUserActivity).toHaveBeenCalledWith(7);
  expect((await call("abc")).status).toBe(400);
});
