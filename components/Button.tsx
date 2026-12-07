import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "outline" | "danger";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
};

const variants: Record<ButtonVariant, string> = {
  primary: "bg-tan text-ink hover:bg-[#c98e59]",
  outline: "border border-teal text-teal hover:bg-teal hover:text-bg",
  danger: "bg-brick text-bg hover:bg-[#98422f]"
};

export function Button({
  children,
  className = "",
  variant = "primary",
  loading = false,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={[
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold uppercase tracking-[0.16em] transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        className
      ].join(" ")}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={17} className="animate-spin" /> : children}
    </button>
  );
}
