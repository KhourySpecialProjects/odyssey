import fs from "node:fs";
import path from "node:path";

/** Role title in seed-users.json -> its e2e folder. */
export const ROLE_FOLDERS: Record<string, string> = {
  User: "user",
  "Content Creator": "contentCreator",
  "Content Editor": "contentEditor",
  Faculty: "faculty",
  "System Admin": "systemAdmin",
};

/** True only on the throwaway local stack (flag set), never against dev. */
export const localSignInEnabled = () => process.env.E2E_TEST_SIGNIN === "1";

/** Saved state: the local sign-in's file on the stack, else the hand-saved auth.json. */
export function authStateFor(folder: string): string {
  return localSignInEnabled()
    ? `e2e/.auth/${folder}.json`
    : `e2e/${folder}/auth.json`;
}

/** The seeded users, read from the one list the stack seeds from. */
export function seededUsers(): {
  email: string;
  role: string;
  folder: string;
}[] {
  const file = path.resolve(__dirname, "../../scripts/verify/seed-users.json");
  const users = JSON.parse(fs.readFileSync(file, "utf8")) as {
    email: string;
    role: string;
  }[];
  return users.map((u) => ({ ...u, folder: ROLE_FOLDERS[u.role] }));
}
