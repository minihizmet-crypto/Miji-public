"use client";

import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────────────────
 * COMPACT 3x3 PIXEL DOT LOADER
 * Staggered blinking dots — used while AI generates
 * images / videos (and anywhere a subtle busy state fits).
 * ───────────────────────────────────────────────────────── */
const DELAYS = Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3);
  const c = i % 3;
  return (c + Math.abs(r - 1)) * 90;
});

export default function PixelDotsLoader({
  className,
  dotClassName,
}: {
  className?: string;
  dotClassName?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 grid-cols-[repeat(3,4px)] gap-[3px] items-center justify-center",
        className,
      )}
    >
      {DELAYS.map((delay, index) => (
        <span
          key={index}
          className={cn("size-1 rounded-full bg-current", dotClassName)}
          style={{
            opacity: 0.15,
            animation: `agent-pixel-on 720ms cubic-bezier(0.23, 1, 0.32, 1) ${delay}ms infinite`,
          }}
        />
      ))}
    </span>
  );
}
