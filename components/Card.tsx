import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={["rounded-2xl bg-white p-5 shadow-[0_8px_30px_rgba(32,57,74,0.08)]", className].join(" ")}
    />
  );
}
