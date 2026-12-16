import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import {
  isContentCreator,
  isAuthorizedUserAdmin,
  isAuthorizedUserFaculty,
} from "@/lib/utils";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { Suspense } from "react";
import { getCachedUserCreation } from "@/lib/requests/cached";
import { getVoyagesAdmin } from "@/lib/requests/voyage";
import { CreateActions } from "@/components/my-content/create-actions";
import { MyContentTabs } from "@/components/my-content/my-content-tabs";

export const metadata: Metadata = {
  title: "Create",
  description: "Share your experience to the other users on Odyssey.",
};

export default async function CreateRoute() {
  const user = await getCurrentUser();
  if (
    !user ||
    !user.email ||
    (!isAuthorizedUserAdmin(user.roles) &&
      !isContentCreator(user.roles) &&
      !isAuthorizedUserFaculty(user.roles))
  )
    redirect("/unauthorized");
  const isAdminOrFaculty =
    isAuthorizedUserAdmin(user.roles) || isAuthorizedUserFaculty(user.roles);

  const [authorizedUser, voyages] = await Promise.all([
    getCachedUserCreation(user.email),
    isAdminOrFaculty ? getVoyagesAdmin() : Promise.resolve([]),
  ]);

  if (!authorizedUser) redirect("/unauthorized");

  const playlists = authorizedUser.created_playlists;

  const showPlaylists =
    isContentCreator(user.roles) || isAuthorizedUserAdmin(user.roles);
  const canCreateDroplets =
    isContentCreator(user.roles) || isAuthorizedUserAdmin(user.roles);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 md:px-[56px] md:py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-ink text-4xl leading-tight font-semibold tracking-tight">
            Create
          </h1>
          <p className="text-muted mt-3 text-sm md:text-xl">
            Draft, submit and track your droplets, playlists and voyages.
          </p>
          <Link
            href="/docs/create"
            className="text-ui text-accent-text mt-2 inline-block underline-offset-2 hover:underline"
          >
            How creating works
          </Link>
        </div>
        <Suspense fallback={null}>
          <CreateActions
            showPlaylists={showPlaylists}
            showVoyages={isAdminOrFaculty}
            canCreateDroplets={canCreateDroplets}
          />
        </Suspense>
      </div>

      <Suspense fallback={null}>
        <MyContentTabs
          droplets={authorizedUser.droplets ?? []}
          playlists={playlists ?? []}
          voyages={voyages}
          showPlaylists={showPlaylists}
          showVoyages={isAdminOrFaculty}
          currentUserId={authorizedUser.id}
        />
      </Suspense>
    </div>
  );
}
