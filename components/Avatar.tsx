type AvatarProps = {
  name?: string | null;
  src?: string | null;
  size?: "sm" | "md" | "lg";
};

const sizes = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-xl"
};

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({ name, src, size = "md" }: AvatarProps) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? "Profile"} className={["rounded-full object-cover", sizes[size]].join(" ")} />
  ) : (
    <div className={["flex items-center justify-center rounded-full bg-sage font-semibold text-bg", sizes[size]].join(" ")}>
      {initials(name ?? "?") || "?"}
    </div>
  );
}
