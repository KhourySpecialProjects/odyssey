import {
  CircleAlert,
  CircleHelp,
  TriangleAlert,
  BookOpenText,
  BadgeInfo,
  Bell,
  Pin,
} from "lucide-react";

// Saved Information callouts hold the old purple class; show them with the info token.
const LEGACY_INFO = ["bg", "purple", "300"].join("-");
export function calloutColor(color?: string | null) {
  return color === LEGACY_INFO
    ? "bg-info-soft border-info-border text-fg"
    : color;
}

export function CalloutIcon({ color }: { color: string }) {
  return (() => {
    const iconStyle = "text-black";
    switch (color.split("-")[1]) {
      case "info":
        return <BadgeInfo className="text-fg" />;
      case "red":
        return <TriangleAlert className={iconStyle} />;
      case "blue":
        return <CircleHelp className={iconStyle} />;
      case "orange":
        return <CircleAlert className={iconStyle} />;
      case "green":
        return <BookOpenText className={iconStyle} />;
      case "purple":
        return <BadgeInfo className={iconStyle} />;
      case "amber":
        return <Bell className={iconStyle} />;
      default:
        return <Pin className={iconStyle} />;
    }
  })();
}
