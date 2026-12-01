/** The outline round a whole block or section, shared by review and lesson notes */
export function MarkOutline({
  box,
  target,
}: {
  box: { top: number; left: number; width: number; height: number };
  /** The one being written for */
  target: boolean;
}) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-[5] rounded-md bg-[var(--mark-wash)]"
      style={{
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        boxShadow: "0 0 0 6px var(--mark-wash)",
        outline: `${target ? 3 : 2}px solid var(--mark-accent)`,
        outlineOffset: 6,
      }}
    />
  );
}
