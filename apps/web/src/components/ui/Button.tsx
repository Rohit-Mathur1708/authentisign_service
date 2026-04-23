import React from "react";
import { cn } from "@/lib/cn";
import { Loader2 } from "lucide-react";

const variants = {
  primary:
    "bg-purple-600 text-white hover:bg-purple-700 focus:ring-purple-500/50",
  secondary:
    "bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-500/10 dark:text-purple-200 dark:hover:bg-purple-500/15 focus:ring-purple-500/20",
  danger:
    "bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-500/20 dark:text-red-400 dark:hover:bg-red-500/30 focus:ring-red-500/50",
  ghost:
    "bg-transparent text-gray-600 hover:bg-gray-100 dark:text-purple-200/70 dark:hover:bg-purple-500/10 focus:ring-purple-500/20",
  outline:
    "border border-gray-300 bg-transparent text-gray-700 hover:bg-gray-50 dark:border-purple-500/20 dark:text-purple-200 dark:hover:bg-purple-500/10 focus:ring-purple-500/20",
};

const sizes = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#070714] disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
