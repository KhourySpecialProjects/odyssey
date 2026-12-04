import { loginErrorMessage } from "@/lib/auth/login-error";

describe("loginErrorMessage", () => {
  it.each([
    [undefined, undefined],
    ["", undefined],
    [42, undefined],
    ["OAuthCallback", "Sign-in didn't finish. Try again."],
    ["Callback", "Sign-in didn't finish. Try again."],
    [["OAuthCallback", "x"], "Sign-in didn't finish. Try again."],
    ["<script>alert(1)</script>", "Sign-in didn't finish. Try again."],
    ["__proto__", "Sign-in didn't finish. Try again."],
    ["AccessDenied", "This account doesn't have access to Odyssey."],
    ["Configuration", "Sign-in isn't working right now. Try again later."],
  ])("%j -> %j", (input, expected) => {
    expect(loginErrorMessage(input)).toBe(expected);
  });
});
