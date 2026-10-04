import * as React from "react";
import { cn } from "@/lib/utils";

export function Actions({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex items-center gap-0.5", className)}>{children}</div>
  );
}

export interface ActionProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export function Action({ label, children, className, ...props }: ActionProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-300 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 dark:focus:ring-zinc-600 transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
