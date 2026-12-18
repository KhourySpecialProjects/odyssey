export const HOME_TABS = ["for-you", "activity", "mentor-chats"] as const;
export type HomeTab = (typeof HOME_TABS)[number];

/** Unknown, legacy or missing values mean For you. */
export function parseHomeTab(raw: string | null | undefined): HomeTab {
  return HOME_TABS.find((t) => t === raw) ?? "for-you";
}
