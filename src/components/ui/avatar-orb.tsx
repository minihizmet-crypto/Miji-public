import * as React from "react";
import { motion } from "motion/react";

/**
 * AvatarOrb — a friendly animated avatar with blinking eyes.
 *
 * - Sizes: "sm" | "md" | "lg" (or a raw pixel number)
 * - Shapes: "circle" | "square" | "squircle"
 * - Colors: pick from PRESETS or pass your own from / to / eye / mouth colors.
 */

export type AvatarSize = "sm" | "md" | "lg";
export type AvatarShape = "circle" | "square" | "squircle";

export interface AvatarPreset {
  /** Human readable preset name. */
  name: string;
  /** Gradient start (top-left). */
  from: string;
  /** Gradient end (bottom-right). */
  to: string;
  /** Eye color. */
  eye: string;
  /** Mouth color. */
  mouth: string;
}

/** Built-in color presets. */
export const PRESETS: Record<string, AvatarPreset> = {
  violet: { name: "Violet", from: "#c4b5fd", to: "#7c3aed", eye: "#1e1b4b", mouth: "#312e81" },
  ocean: { name: "Ocean", from: "#7dd3fc", to: "#2563eb", eye: "#082f49", mouth: "#0c4a6e" },
  mint: { name: "Mint", from: "#6ee7b7", to: "#059669", eye: "#022c22", mouth: "#064e3b" },
  sunset: { name: "Sunset", from: "#fdba74", to: "#e11d48", eye: "#4c0519", mouth: "#881337" },
  lemon: { name: "Lemon", from: "#fde68a", to: "#f59e0b", eye: "#451a03", mouth: "#78350f" },
  rose: { name: "Rose", from: "#fda4af", to: "#e11d48", eye: "#4c0519", mouth: "#881337" },
  sky: { name: "Sky", from: "#bae6fd", to: "#0284c7", eye: "#082f49", mouth: "#0c4a6e" },
  graphite: { name: "Graphite", from: "#cbd5e1", to: "#475569", eye: "#020617", mouth: "#1e293b" },
};

/** Default size in pixels for each named size. */
export const AVATAR_SIZES: Record<AvatarSize, number> = {
  sm: 32,
  md: 48,
  lg: 64,
};

const SHAPE_RADIUS: Record<AvatarShape, string> = {
  circle: "50%",
  square: "22%",
  squircle: "38%",
};

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Named size or explicit pixel size. Defaults to "md". */
  size?: AvatarSize | number;
  /** Visual shape. Defaults to "circle". */
  shape?: AvatarShape;
  /** Preset key (from PRESETS) or a custom preset object. Defaults to "violet". */
  preset?: keyof typeof PRESETS | AvatarPreset;
  /** Whether the eyes blink. Defaults to true. */
  blinking?: boolean;
  /** Accessible label. */
  label?: string;
}

function resolvePreset(preset: AvatarProps["preset"]): AvatarPreset {
  if (!preset) return PRESETS.violet;
  if (typeof preset === "string") return PRESETS[preset] ?? PRESETS.violet;
  return preset;
}

const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
  (
    {
      className,
      size = "md",
      shape = "circle",
      preset = "violet",
      blinking = true,
      label = "Avatar",
      style,
      ...props
    },
    ref,
  ) => {
    const px = typeof size === "number" ? size : AVATAR_SIZES[size] ?? AVATAR_SIZES.md;
    const colors = resolvePreset(preset);
    const radius = SHAPE_RADIUS[shape] ?? SHAPE_RADIUS.circle;

    const eyeWidth = Math.max(2, Math.round(px * 0.1));
    const eyeHeight = Math.max(3, Math.round(px * 0.16));
    const mouthWidth = Math.round(px * 0.22);
    const mouthHeight = Math.max(2, Math.round(px * 0.08));

    return (
      <div
        ref={ref}
        role="img"
        aria-label={label}
        className={className}
        style={{
          position: "relative",
          width: px,
          height: px,
          flexShrink: 0,
          borderRadius: radius,
          backgroundImage: `linear-gradient(135deg, ${colors.from}, ${colors.to})`,
          boxShadow: `inset 0 0 ${Math.round(px * 0.18)}px rgba(255,255,255,0.35), 0 2px 8px rgba(0,0,0,0.15)`,
          overflow: "hidden",
          ...style,
        }}
        {...props}
      >
        {/* Eyes */}
        <motion.span
          aria-hidden
          animate={blinking ? { scaleY: [1, 1, 0.08, 1] } : { scaleY: 1 }}
          transition={
            blinking
              ? {
                  duration: 0.34,
                  times: [0, 0.72, 0.86, 1],
                  repeat: Infinity,
                  repeatDelay: 3.4,
                  ease: "easeInOut",
                }
              : { duration: 0 }
          }
          style={{
            position: "absolute",
            top: "38%",
            left: "29%",
            width: eyeWidth,
            height: eyeHeight,
            borderRadius: 999,
            background: colors.eye,
            transformOrigin: "center",
          }}
        />
        <motion.span
          aria-hidden
          animate={blinking ? { scaleY: [1, 1, 0.08, 1] } : { scaleY: 1 }}
          transition={
            blinking
              ? {
                  duration: 0.34,
                  times: [0, 0.72, 0.86, 1],
                  repeat: Infinity,
                  repeatDelay: 3.4,
                  ease: "easeInOut",
                }
              : { duration: 0 }
          }
          style={{
            position: "absolute",
            top: "38%",
            right: "29%",
            width: eyeWidth,
            height: eyeHeight,
            borderRadius: 999,
            background: colors.eye,
            transformOrigin: "center",
          }}
        />
        {/* Mouth */}
        <span
          aria-hidden
          style={{
            position: "absolute",
            bottom: "24%",
            left: "50%",
            transform: "translateX(-50%)",
            width: mouthWidth,
            height: mouthHeight,
            borderRadius: 999,
            background: colors.mouth,
            opacity: 0.85,
          }}
        />
      </div>
    );
  },
);
Avatar.displayName = "Avatar";

export { Avatar };
export default Avatar;
