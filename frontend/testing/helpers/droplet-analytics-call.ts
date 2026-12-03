import { requireRole } from "@/lib/auth/require-role";
import { fetchAPI } from "@/lib/utils";
import { getDropletAnalytics as realGetDropletAnalytics } from "@/lib/requests/droplet-analytics";

/**
 * Calls `getDropletAnalytics` as an allowed author whose droplet has `lessons`
 * (ODY-509: the action now reads the lessons from Strapi). The test file must
 * `jest.mock("@/lib/auth/require-role")` and `jest.mock("@/lib/utils")`.
 */
export function callDropletAnalyticsAsAuthor(
  dropletId: number,
  lessons: { id: number; name: string }[],
) {
  jest.mocked(requireRole).mockResolvedValue({
    ok: true,
    user: { id: 1, email: "author@example.com", roles: [] },
  });
  jest
    .mocked(fetchAPI)
    .mockResolvedValue([{ authorized_users: [{ id: 1 }], lessons }] as never);
  return realGetDropletAnalytics(dropletId);
}
