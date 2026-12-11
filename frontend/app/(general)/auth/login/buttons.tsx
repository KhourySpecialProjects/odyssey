"use client";

import { Button } from "@/components/ui/button";
import { ArrowRightIcon } from "lucide-react";
import { ClientSafeProvider, signIn } from "next-auth/react";

export default function LoginButtons({
  providers,
  callbackUrl,
}: {
  providers: Record<string, ClientSafeProvider> | null;
  /**
   * Already validated as a same-origin path by the login page. Always passed
   * on: signIn() without one falls back to the current URL, error included,
   * and each failed try nests the login URL one level deeper (ODY-470).
   */
  callbackUrl: string;
}) {
  if (!providers) throw new Error("No auth providers configured");

  return (
    <div className="space-y-3">
      {Object.values(providers).map((provider: ClientSafeProvider) => (
        <div key={provider.name}>
          <Button
            onClick={() => signIn(provider.id, { callbackUrl })}
            after={<ArrowRightIcon />}
            className="dark:bg-slate-300"
          >
            {provider.name === "Azure Active Directory"
              ? "Log in with My Northeastern"
              : `Log in with  ${provider.name}`}
          </Button>
        </div>
      ))}
    </div>
  );
}
