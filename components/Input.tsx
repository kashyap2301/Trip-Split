"use client";

import { Eye, EyeOff } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: LucideIcon;
  error?: string;
};

export function Input({
  label,
  icon: Icon,
  error,
  type = "text",
  className = "",
  ...props
}: InputProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword && visible ? "text" : type;

  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <span className="flex items-center gap-3 border-b border-ink/25 py-3 text-ink focus-within:border-teal">
        {Icon ? <Icon size={18} className="shrink-0 text-teal" /> : null}
        <input
          {...props}
          type={inputType}
          aria-label={label}
          aria-invalid={Boolean(error)}
          className={[
            "min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink/45",
            className
          ].join(" ")}
        />
        {isPassword ? (
          <button
            type="button"
            className="text-teal"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        ) : null}
      </span>
      {error ? <span className="mt-1 block text-sm text-brick">{error}</span> : null}
    </label>
  );
}
