import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/** The kind of a single diff line. */
export type AIDiffLineKind = "added" | "removed" | "unchanged";

/** A single line in an AI-proposed diff. */
export interface AIDiffLine {
  kind: AIDiffLineKind;
  content: string;
  /** Optional original line number. */
  oldNumber?: number;
  /** Optional new line number. */
  newNumber?: number;
}

export interface AIDiffProps {
  className?: string;
  /** The diff lines to render. */
  lines: AIDiffLine[];
  /** Called when the user accepts the change. */
  onAccept?: () => void;
  /** Called when the user rejects the change. */
  onReject?: () => void;
  /** Optional title shown in the header. */
  title?: string;
}

const KIND_STYLES: Record<AIDiffLineKind, string> = {
  added: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  removed: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  unchanged: "text-muted-foreground",
};

const KIND_MARKER: Record<AIDiffLineKind, string> = {
  added: "+",
  removed: "-",
  unchanged: " ",
};

const AIDiff = React.forwardRef<HTMLDivElement, AIDiffProps>(
  ({ className, lines, onAccept, onReject, title = "Proposed changes" }, ref) => {
    const shouldReduceMotion = useReducedMotion();
    const [resolved, setResolved] = React.useState<"accepted" | "rejected" | null>(null);

    const handleAccept = React.useCallback(() => {
      setResolved("accepted");
      onAccept?.();
    }, [onAccept]);

    const handleReject = React.useCallback(() => {
      setResolved("rejected");
      onReject?.();
    }, [onReject]);

    const addedCount = lines.filter((l) => l.kind === "added").length;
    const removedCount = lines.filter((l) => l.kind === "removed").length;

    return (
      <div
        ref={ref}
        className={cn(
          "overflow-hidden rounded-xl border border-border bg-card text-sm shadow-sm",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium text-foreground">{title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              <span className="text-emerald-600 dark:text-emerald-400">+{addedCount}</span>{" "}
              <span className="text-rose-600 dark:text-rose-400">-{removedCount}</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleReject}
              disabled={resolved !== null}
              className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={handleAccept}
              disabled={resolved !== null}
              className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              Accept
            </button>
          </div>
        </div>

        <div className="overflow-x-auto font-mono text-xs leading-relaxed">
          {lines.map((line, index) => (
            <motion.div
              key={index}
              initial={shouldReduceMotion ? false : { opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.18, delay: shouldReduceMotion ? 0 : index * 0.02 }}
              className={cn("flex items-start gap-2 px-3 py-0.5", KIND_STYLES[line.kind])}
            >
              <span className="w-8 shrink-0 select-none text-right text-muted-foreground/60">
                {line.oldNumber ?? ""}
              </span>
              <span className="w-8 shrink-0 select-none text-right text-muted-foreground/60">
                {line.newNumber ?? ""}
              </span>
              <span className="w-3 shrink-0 select-none font-semibold">{KIND_MARKER[line.kind]}</span>
              <span className="whitespace-pre-wrap break-words">{line.content}</span>
            </motion.div>
          ))}
        </div>

        <AnimatePresence>
          {resolved && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className={cn(
                "border-t border-border px-3 py-2 text-xs font-medium",
                resolved === "accepted"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300",
              )}
            >
              {resolved === "accepted" ? "Changes accepted" : "Changes rejected"}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  },
);
AIDiff.displayName = "AIDiff";

export { AIDiff };
export default AIDiff;
