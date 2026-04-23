import React, { forwardRef } from "react";
import { cn } from "@/lib/cn";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1 block text-sm font-medium text-gray-700 dark:text-purple-200"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            "block w-full rounded-xl border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1",
            "border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-purple-500 focus:ring-purple-500",
            "dark:border-purple-500/20 dark:bg-[#0f0e22] dark:text-purple-100 dark:placeholder:text-purple-300/30 dark:focus:border-purple-500/50 dark:focus:ring-purple-500/50",
            "disabled:bg-gray-100 disabled:text-gray-400 dark:disabled:bg-[#0b0a1c] dark:disabled:text-purple-300/30",
            error && "border-red-500 focus:border-red-500 focus:ring-red-500",
            className,
          )}
          {...props}
        />
        {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
      </div>
    );
  },
);

Input.displayName = "Input";
