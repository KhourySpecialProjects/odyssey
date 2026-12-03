import { NextRequest, NextResponse } from "next/server";
import { getUserActivity } from "@/lib/requests/user-activity";
import { requireRole } from "@/lib/auth/require-role";
import { AuthorizedUserRoleTitle } from "@/lib/globals";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    // System Admin only. Roles come from Strapi (requireRole), not the
    // session token, so a revoked role stops working without a re-login.
    const gate = await requireRole([AuthorizedUserRoleTitle.SysAdmin]);
    if (!gate.ok) {
      return NextResponse.json(
        { error: gate.error === "forbidden" ? "Forbidden" : "Unauthorized" },
        { status: gate.error === "forbidden" ? 403 : 401 },
      );
    }

    // Await params in Next.js 15
    const { userId: userIdString } = await params;
    const userId = Number(userIdString);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    // Fetch user activity (this runs server-side, so POSTHOG_API_KEY is available)
    const activities = await getUserActivity(userId);

    return NextResponse.json(activities, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Error in user-activity API route:", error);
    return NextResponse.json(
      { error: "Failed to fetch user activity" },
      { status: 500 },
    );
  }
}

// Alternative: Using Server Actions (if you prefer)
// Create this file instead: app/actions/user-activity.ts
/*
'use server';

import { getUserActivity } from '@/lib/requests/user-activity';

export async function getUserActivityAction(userId: number) {
  try {
    const activities = await getUserActivity(userId);
    return { success: true, data: activities };
  } catch (error) {
    console.error('Error fetching user activity:', error);
    return { success: false, error: 'Failed to fetch activity' };
  }
}
*/
