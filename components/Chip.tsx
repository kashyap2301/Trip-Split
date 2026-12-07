import type { HTMLAttributes } from "react";

export function Chip({ className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...props}
      className={["inline-flex items-center rounded-full bg-cream px-3 py-1 text-xs font-medium text-ink", className].join(" ")}
    />
  );
}
