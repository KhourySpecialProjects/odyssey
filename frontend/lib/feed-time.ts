import { DateTime } from "luxon";

/**
 * The activity feed's times (Figma "Activity item", ODY-1031): "Today,
 * 9:10 AM", "Yesterday", "2 days ago" through 6 days, then "Sep 2", with the
 * year once it isn't this year's. Days are calendar days in `zone` (the
 * browser's when omitted), so "Yesterday" means the date, not 24 hours ago.
 * `dateOnly` takes a "YYYY-MM-DD" day and says "Today" without a time.
 */
export function feedTimeLabel(
  when: Date | string | undefined | null,
  {
    now = new Date(),
    zone,
    dateOnly = false,
  }: { now?: Date; zone?: string; dateOnly?: boolean } = {},
): string {
  const at = toDateTime(when, zone);
  if (!at) return "";
  const today = DateTime.fromJSDate(now, { zone })
    .setLocale("en-US")
    .startOf("day");
  const days = Math.round(today.diff(at.startOf("day"), "days").days);

  if (days === 0) return dateOnly ? "Today" : `Today, ${at.toFormat("h:mm a")}`;
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;
  return at.toFormat(at.year === today.year ? "LLL d" : "LLL d, yyyy");
}

/** The full date (and time) for a tooltip and `<time dateTime>`. */
export function feedTimeDetail(
  when: Date | string | undefined | null,
  { zone, dateOnly = false }: { zone?: string; dateOnly?: boolean } = {},
): { title: string; iso: string } | null {
  const at = toDateTime(when, zone);
  if (!at) return null;
  return dateOnly
    ? { title: at.toFormat("LLL d, yyyy"), iso: at.toISODate() ?? "" }
    : {
        title: at.toFormat("LLL d, yyyy, h:mm a"),
        iso: at.toUTC().toISO() ?? "",
      };
}

// A "YYYY-MM-DD" day parses as midnight in `zone`, the same zone as "now".
function toDateTime(
  when: Date | string | undefined | null,
  zone: string | undefined,
): DateTime | null {
  if (!when) return null;
  const at =
    when instanceof Date
      ? DateTime.fromJSDate(when, { zone })
      : DateTime.fromISO(when, { zone });
  return at.isValid ? at.setLocale("en-US") : null;
}
