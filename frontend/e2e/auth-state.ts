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

/** True for an http URL on localhost or 127.0.0.1 (parsed, not matched). */
export function isLocalUrl(value?: string): boolean {
  try {
    const url = new URL(value ?? "");
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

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
  return users.map((u) => {
    const folder = ROLE_FOLDERS[u.role];
    if (!folder) throw new Error(`No e2e folder for role ${u.role}`);
    return { ...u, folder };
  });
}
