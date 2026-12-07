type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className = "" }: SkeletonProps) {
  return <div aria-hidden="true" className={["animate-pulse rounded-xl bg-cream", className].join(" ")} />;
}
