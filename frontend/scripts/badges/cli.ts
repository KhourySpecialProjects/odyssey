// Prompts shared by the badge scripts (ODY-989, ODY-1045).
import readline from "node:readline/promises";
import { estimateCost } from "@/lib/ai-review/models";
import { BADGE_MODEL } from "@/lib/badges/prompt";

/** True when `yes` is set or the typed answer is "yes". */
export async function confirmYes(
  question: string,
  yes: boolean,
): Promise<boolean> {
  if (yes) return true;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim().toLowerCase() === "yes";
}

export async function confirmSpend(
  count: number,
  yes: boolean,
): Promise<boolean> {
  // 4 calls per droplet (ideas + 3 draws); up to 8 with an ideas retry and 3 redraws
  const cost = (calls: number) =>
    estimateCost(Array(count * calls).fill(6000), "claude-sonnet-5-5", {
      batch: false,
      outputTokensEach: 800,
    }).toFixed(2);
  console.log(
    `${count} droplets, about ${count * 4} calls to ${BADGE_MODEL} (up to ${count * 8} with retries). Rough cost: $${cost(4)}, at most $${cost(8)}.`,
  );
  if (!count) return true;
  return confirmYes("Send them? Type yes to continue: ", yes);
}
