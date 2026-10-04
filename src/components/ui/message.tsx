import * as React from "react";
import { cn } from "@/lib/utils";

export interface MessageProps extends React.HTMLAttributes<HTMLDivElement> {
  from?: "user" | "assistant";
}

export function Message({ from = "assistant", className, children, ...props }: MessageProps) {
  return (
    <div
      className={cn(
        "flex gap-2.5",
        from === "assistant" ? "flex-row" : "flex-row-reverse",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function MessageContent({ className, children }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-stone-100 dark:bg-zinc-800 border border-stone-200/70 dark:border-zinc-700/70 px-4 py-2.5 text-sm leading-relaxed text-stone-800 dark:text-zinc-100",
        className
      )}
    >
      {children}
    </div>
  );
}
