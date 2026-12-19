import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The sea-chart ground behind a landing section: the covers' dashed grid,
 * a few wave strokes and a compass rose, in the route colour so it holds in
 * both themes. Decorative. It sits under the content, so its parent needs
 * `isolate` (or another stacking context) to keep it above the background.
 */
export function ChartBackdrop({
  compass = true,
  className,
}: {
  compass?: boolean;
  /** e.g. a mask that keeps the chart out from behind copy */
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ink = "rgb(var(--sea-route))";
  return (
    <svg
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 h-full w-full",
        className,
      )}
      fill="none"
    >
      <defs>
        <pattern
          id={`${id}-grid`}
          width="48"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M48 0H0V48"
            stroke={ink}
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="2 4"
          />
        </pattern>
        <pattern
          id={`${id}-waves`}
          width="420"
          height="300"
          patternUnits="userSpaceOnUse"
        >
          <g
            stroke={ink}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeOpacity="0.7"
          >
            <path d="M40 60q8-6 16 0t16 0" />
            <path d="M300 130q8-6 16 0t16 0" />
            <path d="M150 240q8-6 16 0t16 0" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id}-grid)`} />
      <rect width="100%" height="100%" fill={`url(#${id}-waves)`} />
      {compass && (
        <g transform="translate(-64 64)" className="max-sm:hidden">
          <svg x="100%" y="0" overflow="visible">
            <circle r="26" stroke={ink} strokeWidth="1.2" />
            <path d="M0-22L5 0 0 22-5 0z" fill={ink} />
            <text
              y="-34"
              textAnchor="middle"
              fill={ink}
              fontSize="11"
              fontWeight="600"
            >
              N
            </text>
          </svg>
        </g>
      )}
    </svg>
  );
}
