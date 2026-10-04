import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { Presence } from "@radix-ui/react-presence";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/* -------------------------------------------------------------------------- */
/*                                    Root                                    */
/* -------------------------------------------------------------------------- */

interface SuggestionsContextValue {
  onSelect?: (value: string) => void;
  query?: string;
}

const SuggestionsContext = React.createContext<SuggestionsContextValue>({});

/** Access the surrounding Suggestions context. */
export function useSuggestions(): SuggestionsContextValue {
  return React.useContext(SuggestionsContext);
}

export interface SuggestionsProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect"> {
  /** Called when any child Suggestion is chosen. */
  onSelect?: (value: string) => void;
  /** Current query used to highlight matching text in children. */
  query?: string;
}

/**
 * Root provider for a set of suggestions. Supplies `onSelect` and `query` to
 * every nested Suggestion / SuggestionList.
 */
const Suggestions = React.forwardRef<HTMLDivElement, SuggestionsProps>(
  ({ className, onSelect, query, children, ...props }, ref) => (
    <SuggestionsContext.Provider value={{ onSelect, query }}>
      <div ref={ref} className={cn("relative", className)} {...props}>
        {children}
      </div>
    </SuggestionsContext.Provider>
  ),
);
Suggestions.displayName = "Suggestions";

/* -------------------------------------------------------------------------- */
/*                              SuggestionList                                */
/* -------------------------------------------------------------------------- */

export const suggestionListVariants = cva("", {
  variants: {
    layout: {
      wrap: "flex flex-wrap gap-2",
      inline: "flex flex-nowrap items-center gap-2 overflow-x-auto pb-1",
      stack: "flex flex-col gap-1.5",
    },
  },
  defaultVariants: {
    layout: "wrap",
  },
});

export interface SuggestionListProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof suggestionListVariants> {}

const SuggestionList = React.forwardRef<HTMLDivElement, SuggestionListProps>(
  ({ className, layout, ...props }, ref) => (
    <div
      ref={ref}
      role="list"
      className={cn(suggestionListVariants({ layout }), className)}
      {...props}
    />
  ),
);
SuggestionList.displayName = "SuggestionList";

/* -------------------------------------------------------------------------- */
/*                                highlightText                               */
/* -------------------------------------------------------------------------- */

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Split `text` and wrap occurrences of `query` in a <mark>. Returns the raw
 * string when there is no query.
 */
export function highlightText(text: string, query?: string): React.ReactNode {
  if (!query) return text;
  const trimmed = query.trim();
  if (!trimmed) return text;

  const parts = text.split(new RegExp(`(${escapeRegExp(trimmed)})`, "ig"));
  const lowerQuery = trimmed.toLowerCase();

  return parts.map((part, index) =>
    part.toLowerCase() === lowerQuery ? (
      <mark
        key={index}
        className="rounded-sm bg-primary/20 px-0.5 text-foreground"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    ),
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Suggestion                                 */
/* -------------------------------------------------------------------------- */

const suggestionVariants = cva(
  "group inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-sm text-foreground transition-colors hover:border-primary/40 hover:bg-accent",
  {
    variants: {
      size: {
        sm: "px-3 py-1 text-xs",
        default: "px-3.5 py-1.5 text-sm",
        lg: "px-4 py-2 text-base",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

export interface SuggestionProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onSelect">,
    VariantProps<typeof suggestionVariants> {
  /** The value emitted when the suggestion is chosen. Defaults to `label`. */
  value?: string;
  /** Visible text (also used for highlight matching). */
  label: string;
  /** Optional secondary description. */
  description?: string;
  /** Optional leading icon. */
  icon?: React.ReactNode;
  /** Called with the chosen value; falls back to the Suggestions context. */
  onSelect?: (value: string) => void;
  /** Render the child element instead of a <button>. */
  asChild?: boolean;
}

const Suggestion = React.forwardRef<HTMLButtonElement, SuggestionProps>(
  (
    {
      className,
      value,
      label,
      description,
      icon,
      onSelect,
      asChild = false,
      size,
      onClick,
      ...props
    },
    ref,
  ) => {
    const context = useSuggestions();
    const emitted = value ?? label;

    const handleClick = React.useCallback(
      (event: React.MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        (onSelect ?? context.onSelect)?.(emitted);
      },
      [onClick, onSelect, context.onSelect, emitted],
    );

    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : "button"}
        role="listitem"
        data-value={emitted}
        className={cn(suggestionVariants({ size }), className)}
        onClick={handleClick}
        {...props}
      >
        {icon ? <span className="shrink-0 text-muted-foreground">{icon}</span> : null}
        <span className="flex min-w-0 flex-col items-start text-left">
          <span className="truncate">{highlightText(label, context.query)}</span>
          {description ? (
            <span className="truncate text-xs text-muted-foreground">
              {highlightText(description, context.query)}
            </span>
          ) : null}
        </span>
      </Comp>
    );
  },
);
Suggestion.displayName = "Suggestion";

/* -------------------------------------------------------------------------- */
/*                              SuggestionPanel                               */
/* -------------------------------------------------------------------------- */

interface SuggestionPanelContextValue {
  onClose?: () => void;
}

const SuggestionPanelContext = React.createContext<SuggestionPanelContextValue>({});

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface SuggestionPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Whether the panel is mounted/visible. */
  open?: boolean;
  /** Called when the panel requests to open or close. */
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}

/**
 * A floating, focus-trapped panel for suggestions. Mounting is animated via
 * Radix `Presence`; focus is trapped while open and released on close.
 */
const SuggestionPanel = React.forwardRef<HTMLDivElement, SuggestionPanelProps>(
  ({ className, open = false, onOpenChange, children, ...props }, forwardedRef) => {
    const innerRef = React.useRef<HTMLDivElement>(null);
    React.useImperativeHandle(forwardedRef, () => innerRef.current as HTMLDivElement);

    React.useEffect(() => {
      if (!open) return;
      const node = innerRef.current;
      if (!node) return;

      const getFocusable = () =>
        Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null || el === document.activeElement,
        );

      // Move focus inside the panel.
      const first = getFocusable()[0];
      first?.focus();

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onOpenChange?.(false);
          return;
        }
        if (event.key !== "Tab") return;

        const items = getFocusable();
        if (items.length === 0) {
          event.preventDefault();
          return;
        }
        const firstEl = items[0];
        const lastEl = items[items.length - 1];

        if (event.shiftKey && document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        } else if (!event.shiftKey && document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      };

      document.addEventListener("keydown", handleKeyDown, true);
      return () => document.removeEventListener("keydown", handleKeyDown, true);
    }, [open, onOpenChange]);

    const close = React.useCallback(() => onOpenChange?.(false), [onOpenChange]);

    return (
      <Presence present={open}>
        <div
          ref={innerRef}
          role="dialog"
          aria-modal="true"
          data-state={open ? "open" : "closed"}
          className={cn(
            "absolute z-50 w-72 overflow-hidden rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg outline-none",
            "data-[state=closed]:opacity-0",
            className,
          )}
          {...props}
        >
          <SuggestionPanelContext.Provider value={{ onClose: close }}>
            {children}
          </SuggestionPanelContext.Provider>
        </div>
      </Presence>
    );
  },
);
SuggestionPanel.displayName = "SuggestionPanel";

const SuggestionPanelHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("mb-2 flex items-center justify-between gap-2", className)}
    {...props}
  />
));
SuggestionPanelHeader.displayName = "SuggestionPanelHeader";

export interface SuggestionPanelTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  /** Render the child element instead of an <h3>. */
  asChild?: boolean;
}

const SuggestionPanelTitle = React.forwardRef<HTMLHeadingElement, SuggestionPanelTitleProps>(
  ({ className, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "h3";
    return (
      <Comp
        ref={ref}
        className={cn("text-sm font-semibold text-foreground", className)}
        {...props}
      />
    );
  },
);
SuggestionPanelTitle.displayName = "SuggestionPanelTitle";

export interface SuggestionPanelCloseProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

const SuggestionPanelClose = React.forwardRef<HTMLButtonElement, SuggestionPanelCloseProps>(
  ({ className, onClick, ...props }, ref) => {
    const { onClose } = React.useContext(SuggestionPanelContext);

    return (
      <Button
        ref={ref}
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Close suggestions"
        className={cn("h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground", className)}
        onClick={(event) => {
          onClick?.(event);
          onClose?.();
        }}
        {...props}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5"
          aria-hidden
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </Button>
    );
  },
);
SuggestionPanelClose.displayName = "SuggestionPanelClose";

const SuggestionPanelContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("flex flex-col gap-1.5", className)} {...props} />
));
SuggestionPanelContent.displayName = "SuggestionPanelContent";

export {
  Suggestions,
  SuggestionList,
  Suggestion,
  SuggestionPanel,
  SuggestionPanelHeader,
  SuggestionPanelTitle,
  SuggestionPanelClose,
  SuggestionPanelContent,
};

export default Suggestions;
