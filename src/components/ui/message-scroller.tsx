import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * MessageScroller — konuşma etrafındaki kaydırılabilir kapsayıcı.
 */
const MessageScroller = React.forwardRef<HTMLDivElement, React.ComponentPropsWithRef<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="message-scroller"
      className={cn("flex h-[55vh] w-full flex-col gap-4 overflow-y-auto p-4", className)}
      {...props}
    />
  )
);
MessageScroller.displayName = "MessageScroller";

export { MessageScroller };
