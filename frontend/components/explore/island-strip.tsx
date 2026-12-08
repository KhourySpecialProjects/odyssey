import { cn } from "@/lib/utils";
import type { IslandStatus } from "@/lib/voyage-stats";

export interface StripIsland {
  nodeId: number;
  title: string;
  status: IslandStatus;
  isCurrent: boolean;
}

function IslandGlyph({ done }: { done: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="32"
      height="28"
      viewBox="0 0 32 28"
      fill="none"
      className="text-fg"
    >
      <ellipse
        cx="16"
        cy="16"
        rx="14"
        ry="9"
        fill="currentColor"
        className={done ? "text-accent" : "text-muted"}
      />
      <ellipse
        cx="16"
        cy="16"
        rx="14"
        ry="9"
        stroke="currentColor"
        strokeOpacity="0.35"
      />
      {done ? (
        <path
          d="M10 16 l4 4 l8 -9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-on-accent"
        />
      ) : (
        <circle cx="16" cy="15" r="3" fill="currentColor" fillOpacity="0.4" />
      )}
    </svg>
  );
}

/** The main path of a voyage as a strip of islands, one equal column each. */
export function IslandStrip({
  title,
  islands,
  started,
}: {
  title: string;
  islands: StripIsland[];
  started: boolean;
}) {
  if (islands.length === 0) return null;
  return (
    <ol
      aria-label={`Main path of ${title}`}
      className="grid"
      style={{
        gridTemplateColumns: `repeat(${islands.length}, minmax(0, 1fr))`,
      }}
    >
      {islands.map((island, i) => {
        const done = island.status === "done";
        const current = started && island.isCurrent && !done;
        const prevDone = i > 0 && islands[i - 1].status === "done";
        return (
          <li
            key={island.nodeId}
            data-testid="island"
            data-done={done}
            aria-current={current ? "step" : undefined}
            className="relative flex justify-center"
          >
            {i > 0 && (
              <span
                aria-hidden="true"
                data-testid="island-connector"
                className={cn(
                  "absolute top-1/2 h-0 -translate-y-1/2 border-t",
                  prevDone
                    ? "border-accent border-solid"
                    : "border-strong border-dashed",
                )}
                style={{ left: "calc(-50% + 18px)", right: "calc(50% + 18px)" }}
              />
            )}
            <span
              className={cn(
                "relative rounded-md",
                current && "outline-accent outline outline-2",
              )}
            >
              <IslandGlyph done={done} />
            </span>
            <span className="sr-only">
              {`Island ${i + 1}: ${island.title}${done ? ", completed" : ""}${current ? ", you are here" : ""}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
