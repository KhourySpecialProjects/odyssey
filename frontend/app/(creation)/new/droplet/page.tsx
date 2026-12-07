import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isAuthorizedUserAdmin, isContentCreator } from "@/lib/utils";

// New droplet is a dialog on the Create list now; this route keeps old links working.
export default async function CreateDropletRoute() {
  const user = await getCurrentUser();
  if (
    !user ||
    (!isContentCreator(user.roles) && !isAuthorizedUserAdmin(user.roles))
  )
    return notFound();
  redirect("/my-content?tab=droplets&new=droplet");
}
