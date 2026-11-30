import { errorName } from "@/lib/mentor/chat-history";
import { learnerBlock } from "@/lib/mentor/learner";
import {
  getLearnerContext,
  studentAllowsPersonalization,
} from "@/lib/mentor/learner-source";
import type { MentorSource } from "@/lib/mentor/source";
import { getMentorSetting } from "@/lib/requests/mentor-setting";

/** How long the optional learner lookup may hold a live answer before it goes without one */
export const LEARNER_TIMEOUT_MS = 1500;

async function lookup(
  userId: number,
  droplet: MentorSource["droplet"],
): Promise<string | undefined> {
  try {
    const { personalize } = await getMentorSetting();
    if (!personalize || !(await studentAllowsPersonalization(userId))) {
      return undefined;
    }
    const learner = await getLearnerContext(userId, droplet);
    return learner ? learnerBlock(learner) : undefined;
  } catch (error) {
    console.error("[mentor] learner block failed:", errorName(error));
    return undefined;
  }
}

/** ODY-938: the learner block when both switches are on; undefined on any failure or timeout, never rejects */
export async function learnerFor(
  userId: number,
  droplet: MentorSource["droplet"],
  timeoutMs = LEARNER_TIMEOUT_MS,
): Promise<string | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      console.warn("[mentor] learner block timed out");
      resolve(undefined);
    }, timeoutMs);
  });
  try {
    return await Promise.race([lookup(userId, droplet), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
