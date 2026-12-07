import PublicProfilePage from "@/app/(general)/prof/[username]/page";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserByEmail } from "@/lib/requests/authorized-user-server";
import { getPickedBadges } from "@/lib/requests/droplet-badge";
import { PrivateProfileError } from "@/app/(general)/prof/[username]/private-profile-error";

jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/lib/auth/current-user-id", () => ({
  getAuthorizedUserId: jest.fn(),
}));
jest.mock("@/lib/requests/authorized-user-server", () => ({
  getAuthorizedUserByEmail: jest.fn(),
}));
jest.mock("@/lib/requests/cached", () => ({ getCachedUserSocial: jest.fn() }));
jest.mock("@/lib/requests/enrollment-server", () => ({
  getEnrollmentsByAuthorizedUser: jest.fn(),
}));
jest.mock("@/lib/requests/friends", () => ({ fetchFriends: jest.fn() }));
jest.mock("@/lib/requests/feed", () => ({ fetchUserAnnouncements: jest.fn() }));
jest.mock("@/lib/requests/droplet-badge", () => ({
  getPickedBadges: jest.fn(),
}));
jest.mock("@/app/(general)/prof/[username]/profile-content", () => ({
  ProfileContent: () => null,
}));

it("returns PrivateProfileError for a private profile and reads no badges", async () => {
  (getCurrentUser as jest.Mock).mockResolvedValue({
    email: "other@northeastern.edu",
    roles: [],
  });
  (getAuthorizedUserByEmail as jest.Mock).mockResolvedValue({
    id: 5,
    isPublic: false,
  });
  const result = await PublicProfilePage({
    params: Promise.resolve({ username: "owner" }),
  });
  expect(result.type).toBe(PrivateProfileError);
  expect(getPickedBadges).not.toHaveBeenCalled();
});
