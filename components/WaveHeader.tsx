type WaveHeaderProps = {
  compact?: boolean;
};

export function WaveHeader({ compact = false }: WaveHeaderProps) {
  return (
    <header
      className={[
        "relative z-0 overflow-hidden bg-tan text-ink",
        compact ? "mb-10 px-6 pb-4 pt-4" : "mb-16 px-6 pb-16 pt-12"
      ].join(" ")}
    >
      <div className="relative z-10 mx-auto flex max-w-3xl items-center gap-3">
        <div
          className={[
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream p-[5px] shadow-sm"
          ].join(" ")}
        >
          <img src="/logo.png" alt="" className="h-[30px] w-[30px] object-contain" />
        </div>
        <span className={compact ? "text-xl font-semibold tracking-tight" : "text-2xl font-semibold tracking-tight"}>
          Trip split
        </span>
      </div>
      <div
        className={[
          "absolute left-[-10%] z-0 w-[120%] rounded-[50%] bg-bg",
          compact ? "-bottom-6 h-12" : "-bottom-12 h-24"
        ].join(" ")}
      />
    </header>
  );
}
