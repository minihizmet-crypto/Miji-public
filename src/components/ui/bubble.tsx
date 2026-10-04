import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Bubble — tek bir mesajın görünür yüzeyini (kabarcığı) taşır.
 * Satır düzenini Message sahiplenir; görünen balonu içinde Bubble/BubbleContent render edin.
 */
const Bubble = React.forwardRef<HTMLDivElement, React.ComponentPropsWithRef<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="bubble"
      className={cn("flex w-full items-start gap-2", className)}
      {...props}
    />
  )
);
Bubble.displayName = "Bubble";

const BubbleContent = React.forwardRef<HTMLDivElement, React.ComponentPropsWithRef<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="bubble-content"
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-tl-xl rounded-br-xl rounded-tr-xl border border-border bg-card px-3.5 py-2.5 text-sm text-card-foreground shadow-xs",
        className
      )}
      {...props}
    />
  )
);
BubbleContent.displayName = "BubbleContent";

export { Bubble, BubbleContent };
