import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Marker — devam eden (akış halindeki) bir durumu/uyarıyı gösterir.
 * Erişilebilirlik için role="status" ile kullanın.
 */
const Marker = React.forwardRef<HTMLDivElement, React.ComponentPropsWithRef<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="marker"
      className={cn("flex w-full items-start gap-2 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
);
Marker.displayName = "Marker";

const MarkerIcon = React.forwardRef<HTMLDivElement, React.ComponentPropsWithRef<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="marker-icon"
      className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center", className)}
      {...props}
    />
  )
);
MarkerIcon.displayName = "MarkerIcon";

const MarkerContent = React.forwardRef<HTMLDivElement, React.ComponentPropsWithRef<"div">>(
  ({ className, ...props }, ref) => (
    <div ref={ref} data-slot="marker-content" className={cn("min-w-0 flex-1", className)} {...props} />
  )
);
MarkerContent.displayName = "MarkerContent";

export { Marker, MarkerIcon, MarkerContent };
