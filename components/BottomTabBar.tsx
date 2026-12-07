import { Map, UserRound } from "lucide-react";
import Link from "next/link";

type BottomTabBarProps = {
  active: "trips" | "profile";
};

export function BottomTabBar({ active }: BottomTabBarProps) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/10 bg-bg/95 px-6 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-md items-center justify-around">
        <Link href="/" className={active === "trips" ? "flex flex-col items-center gap-1 text-teal" : "flex flex-col items-center gap-1 text-ink/45"}>
          <Map size={21} />
          <span className="text-xs font-medium">Trips</span>
        </Link>
        <Link href="/profile" className={active === "profile" ? "flex flex-col items-center gap-1 text-teal" : "flex flex-col items-center gap-1 text-ink/45"}>
          <UserRound size={21} />
          <span className="text-xs font-medium">Profile</span>
        </Link>
      </div>
    </nav>
  );
}
