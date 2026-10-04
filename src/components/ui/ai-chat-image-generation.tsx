import * as React from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

export interface GeneratedImage {
  id: string;
  url: string;
  alt?: string;
  prompt?: string;
}

export type ImageGenerationStatus = "idle" | "generating" | "done" | "error";

export interface ImageGenerationProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The prompt used to generate images. */
  prompt?: string;
  /** Generated images to display. */
  images?: GeneratedImage[];
  /** Current status. Defaults to "idle". */
  status?: ImageGenerationStatus;
  /** Generation progress 0-100, shown while generating. */
  progress?: number;
  /** Number of placeholder tiles to show while generating (when no images yet). */
  count?: number;
  /** Called when the user clicks regenerate. */
  onRegenerate?: () => void;
}

const ImageGeneration = React.forwardRef<HTMLDivElement, ImageGenerationProps>(
  (
    {
      className,
      prompt,
      images = [],
      status = "idle",
      progress,
      count = 4,
      onRegenerate,
      ...props
    },
    ref,
  ) => {
    const isGenerating = status === "generating";
    const showPlaceholders = isGenerating && images.length === 0;

    return (
      <div
        ref={ref}
        className={cn(
          "w-full overflow-hidden rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm",
          className,
        )}
        {...props}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Image generation
            </p>
            {prompt ? (
              <p className="mt-0.5 truncate text-sm text-foreground">{prompt}</p>
            ) : null}
          </div>
          {onRegenerate ? (
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isGenerating}
              className="shrink-0 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
            >
              Regenerate
            </button>
          ) : null}
        </div>

        {status === "error" ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Something went wrong while generating the image.
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          {images.map((image, index) => (
            <motion.figure
              key={image.id}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="overflow-hidden rounded-xl border border-border bg-muted"
            >
              <img
                src={image.url}
                alt={image.alt ?? image.prompt ?? prompt ?? "Generated image"}
                className="aspect-square w-full object-cover"
                loading="lazy"
              />
            </motion.figure>
          ))}

          {showPlaceholders
            ? Array.from({ length: count }).map((_, index) => (
                <motion.div
                  key={`placeholder-${index}`}
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: [0.4, 0.8, 0.4] }}
                  transition={{ duration: 1.4, repeat: Infinity, delay: index * 0.15 }}
                  className="aspect-square w-full animate-pulse rounded-xl border border-border bg-muted"
                />
              ))
            : null}
        </div>

        {isGenerating ? (
          <div className="mt-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(0, progress ?? 0))}%` }}
                transition={{ ease: "easeOut", duration: 0.4 }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Generating{typeof progress === "number" ? ` — ${Math.round(progress)}%` : "…"}
            </p>
          </div>
        ) : null}

        {status === "done" && images.length === 0 ? (
          <p className="text-sm text-muted-foreground">No images were generated.</p>
        ) : null}
      </div>
    );
  },
);
ImageGeneration.displayName = "ImageGeneration";

export { ImageGeneration };
export default ImageGeneration;
