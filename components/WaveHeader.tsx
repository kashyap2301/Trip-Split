import { MapPin } from "lucide-react";

export function WaveHeader() {
  return (
    <header className="relative z-0 mb-16 overflow-hidden bg-tan px-6 pb-16 pt-12 text-ink">
      <div className="relative z-10 mx-auto flex max-w-md items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-sage text-bg shadow-sm">
          <MapPin size={23} strokeWidth={2.5} />
        </div>
        <span className="text-2xl font-semibold tracking-tight">Trip split</span>
      </div>
      <div className="absolute -bottom-12 left-[-10%] z-0 h-24 w-[120%] rounded-[50%] bg-bg" />
    </header>
  );
}
