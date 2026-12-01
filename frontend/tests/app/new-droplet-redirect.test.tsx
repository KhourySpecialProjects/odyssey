import CreateDropletRoute from "@/app/(creation)/new/droplet/page";
import { getCurrentUser } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";

jest.mock("@/lib/auth/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => "not-found"),
  redirect: jest.fn(),
}));

describe("/new/droplet", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    { name: "Content Creator", roles: ["Content Creator"], allowed: true },
    { name: "System Admin", roles: ["System Admin"], allowed: true },
    { name: "Faculty", roles: ["Faculty"], allowed: false },
    { name: "Content Editor", roles: ["Content Editor"], allowed: false },
    { name: "no roles", roles: [], allowed: false },
  ])("handles $name", async ({ roles, allowed }) => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ roles });
    await CreateDropletRoute();
    if (allowed) {
      expect(redirect).toHaveBeenCalledWith(
        "/my-content?tab=droplets&new=droplet",
      );
      expect(notFound).not.toHaveBeenCalled();
    } else {
      expect(notFound).toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    }
  });

  it("is not found when signed out", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue(null);
    await CreateDropletRoute();
    expect(notFound).toHaveBeenCalled();
  });
});
