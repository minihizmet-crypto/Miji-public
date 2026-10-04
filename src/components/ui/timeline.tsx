import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, Circle, Clock, TriangleAlert, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

/** Status of a single timeline entry. */
export type TimelineStatus = "default" | "success" | "error" | "warning" | "pending";

/** A single entry in the Timeline. */
export interface TimelineItem {
  id?: string;
  /** Primary heading of the entry. */
  title: React.ReactNode;
  /** Secondary supporting text. */
  description?: React.ReactNode;
  /** Short timestamp / meta label. */
  timestamp?: React.ReactNode;
  /** Custom icon; falls back to a status icon. */
  icon?: React.ReactNode;
  /** Color/meaning of the entry. Defaults to "default". */
  status?: TimelineStatus;
  /** Optional richer body rendered under the title. */
  content?: React.ReactNode;
}

/* -------------------------------------------------------------------------- */
/*                                  Variants                                  */
/* -------------------------------------------------------------------------- */

export const timelineVariants = cva("relative", {
  variants: {
    orientation: {
      vertical: "flex flex-col",
      horizontal: "flex flex-row items-start overflow-x-auto",
    },
    variant: {
      default: "gap-6",
      compact: "gap-3",
      card: "gap-4",
    },
  },
  defaultVariants: {
    orientation: "vertical",
    variant: "default",
  },
});

export const timelineItemVariants = cva("relative flex", {
  variants: {
    orientation: {
      vertical: "flex-row gap-3",
      horizontal: "flex-col gap-2 pr-6",
    },
    status: {
      default: "",
      success: "",
      error: "",
      warning: "",
      pending: "opacity-80",
    },
  },
  defaultVariants: {
    orientation: "vertical",
    status: "default",
  },
});

export const timelineConnectorVariants = cva("bg-border", {
  variants: {
    style: {
      solid: "border-0",
      dashed: "border-0 bg-transparent border-l border-dashed border-border",
      dotted: "border-0 bg-transparent border-l border-dotted border-border",
    },
  },
  defaultVariants: {
    style: "solid",
  },
});

export const timelineIconVariants = cva(
  "relative z-10 flex shrink-0 items-center justify-center rounded-full border bg-background [&_svg]:shrink-0",
  {
    variants: {
      size: {
        sm: "h-6 w-6 [&_svg]:h-3 [&_svg]:w-3",
        md: "h-8 w-8 [&_svg]:h-4 [&_svg]:w-4",
        lg: "h-10 w-10 [&_svg]:h-5 [&_svg]:w-5",
      },
      status: {
        default: "border-border text-muted-foreground",
        success: "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
        error: "border-rose-500/40 text-rose-600 dark:text-rose-400",
        warning: "border-amber-500/40 text-amber-600 dark:text-amber-400",
        pending: "border-primary/40 text-primary",
      },
    },
    defaultVariants: {
      size: "md",
      status: "default",
    },
  },
);

export const timelineContentVariants = cva("min-w-0 flex-1", {
  variants: {
    variant: {
      default: "pb-6",
      compact: "pb-3",
      card: "rounded-lg border border-border bg-card p-3 shadow-sm",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

/* -------------------------------------------------------------------------- */
/*                                  Timeline                                  */
/* -------------------------------------------------------------------------- */

function statusIcon(status: TimelineStatus): React.ReactNode {
  switch (status) {
    case "success":
      return <Check />;
    case "error":
      return <X />;
    case "warning":
      return <TriangleAlert />;
    case "pending":
      return <Clock />;
    default:
      return <Circle />;
  }
}

export interface TimelineProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof timelineVariants> {
  /** Entries to render. */
  items?: TimelineItem[];
  /** Line style between entries. Defaults to "solid". */
  connectorStyle?: "solid" | "dashed" | "dotted";
  /** Icon size. Defaults to "md". */
  iconSize?: "sm" | "md" | "lg";
  /** Wrap the list in a ScrollArea. */
  scrollable?: boolean;
  /** Height used when `scrollable`. Defaults to 320. */
  scrollHeight?: number | string;
}

interface TimelineRowProps {
  item: TimelineItem;
  isLast: boolean;
  orientation: "vertical" | "horizontal";
  variant: "default" | "compact" | "card";
  connectorStyle: "solid" | "dashed" | "dotted";
  iconSize: "sm" | "md" | "lg";
}

function TimelineRow({
  item,
  isLast,
  orientation,
  variant,
  connectorStyle,
  iconSize,
}: TimelineRowProps) {
  const status: TimelineStatus = item.status ?? "default";

  return (
    <div
      className={timelineItemVariants({ orientation, status })}
      data-status={status}
    >
      <div className="relative flex flex-col items-center">
        <span className={timelineIconVariants({ size: iconSize, status })}>
          {item.icon ?? statusIcon(status)}
        </span>
        {!isLast && orientation === "vertical" ? (
          <span
            aria-hidden
            className={cn(
              "absolute left-1/2 top-full h-full -translate-x-1/2",
              timelineConnectorVariants({ style: connectorStyle }),
            )}
          />
        ) : null}
      </div>

      <div className={timelineContentVariants({ variant })}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="text-sm font-medium text-foreground">{item.title}</span>
          {item.timestamp ? (
            <span className="text-xs text-muted-foreground">{item.timestamp}</span>
          ) : null}
        </div>
        {item.description ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{item.description}</p>
        ) : null}
        {item.content ? <div className="mt-2">{item.content}</div> : null}
      </div>
    </div>
  );
}

const Timeline = React.forwardRef<HTMLDivElement, TimelineProps>(
  (
    {
      className,
      items,
      children,
      orientation = "vertical",
      variant = "default",
      connectorStyle = "solid",
      iconSize = "md",
      scrollable = false,
      scrollHeight = 320,
      ...props
    },
    ref,
  ) => {
    const list = (
      <div
        ref={ref}
        role="list"
        className={cn(timelineVariants({ orientation, variant }), className)}
        {...props}
      >
        {items?.map((item, index) => (
          <TimelineRow
            key={item.id ?? index}
            item={item}
            isLast={index === (items.length ?? 0) - 1}
            orientation={orientation ?? "vertical"}
            variant={variant ?? "default"}
            connectorStyle={connectorStyle}
            iconSize={iconSize}
          />
        ))}
        {children}
      </div>
    );

    if (!scrollable) return list;

    return (
      <ScrollArea style={{ height: scrollHeight }} className="pr-3">
        {list}
      </ScrollArea>
    );
  },
);
Timeline.displayName = "Timeline";

/* -------------------------------------------------------------------------- */
/*                                  Examples                                  */
/* -------------------------------------------------------------------------- */

const EXAMPLE_ITEMS: TimelineItem[] = [
  {
    id: "1",
    title: "Order placed",
    description: "Your order has been received.",
    timestamp: "09:12",
    status: "success",
  },
  {
    id: "2",
    title: "Payment confirmed",
    description: "Payment of $42.00 captured.",
    timestamp: "09:15",
    status: "success",
  },
  {
    id: "3",
    title: "Preparing shipment",
    description: "We are packing your items.",
    timestamp: "11:40",
    status: "pending",
  },
  {
    id: "4",
    title: "Out for delivery",
    timestamp: "—",
    status: "default",
  },
];

export function TimelineDefaultExample() {
  return (
    <div className="w-full max-w-md p-4">
      <Timeline items={EXAMPLE_ITEMS} />
    </div>
  );
}

export function TimelineCompactExample() {
  return (
    <div className="w-full max-w-md p-4">
      <Timeline items={EXAMPLE_ITEMS.slice(0, 3)} variant="compact" iconSize="sm" />
    </div>
  );
}

export function TimelineCardExample() {
  return (
    <div className="w-full max-w-md p-4">
      <Timeline items={EXAMPLE_ITEMS} variant="card" connectorStyle="dashed" />
    </div>
  );
}

export function TimelineScrollableExample() {
  return (
    <div className="w-full max-w-md p-4">
      <Timeline items={EXAMPLE_ITEMS} scrollable scrollHeight={220} />
    </div>
  );
}

export function TimelineExample() {
  return <TimelineDefaultExample />;
}

export { Timeline };
export default Timeline;
