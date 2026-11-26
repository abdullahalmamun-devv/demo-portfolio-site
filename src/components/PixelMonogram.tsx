export function PixelMonogram({
  size = 24,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 9 9"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      <g fill="currentColor">
        <rect x="2" y="1" width="3" height="1" />
        <rect x="1" y="2" width="1" height="1" />
        <rect x="5" y="2" width="1" height="1" />
        <rect x="0" y="3" width="1" height="5" />
        <rect x="6" y="3" width="1" height="5" />
        <rect x="1" y="5" width="5" height="1" />
      </g>
      <rect x="8" y="7" width="1" height="1" fill="var(--accent-blue)" />
    </svg>
  );
}

export function PixelCorners({ inset = "10px" }: { inset?: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        style={{ top: inset, left: inset }}
        className="pointer-events-none absolute h-1 w-1 bg-[var(--pixel-corner)]"
      />
      <span
        aria-hidden="true"
        style={{ top: inset, right: inset }}
        className="pointer-events-none absolute h-1 w-1 bg-[var(--pixel-corner)]"
      />
      <span
        aria-hidden="true"
        style={{ bottom: inset, left: inset }}
        className="pointer-events-none absolute h-1 w-1 bg-[var(--pixel-corner)]"
      />
      <span
        aria-hidden="true"
        style={{ bottom: inset, right: inset }}
        className="pointer-events-none absolute h-1 w-1 bg-[var(--pixel-corner)]"
      />
    </>
  );
}
