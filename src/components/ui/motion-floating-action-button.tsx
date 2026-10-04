import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

const actions = [
  { label: "Kamera", icon: "camera" },
  { label: "Görsel", icon: "image" },
  { label: "Dosya", icon: "file" },
  { label: "Düzenle", icon: "edit" },
];

function ActionSvg({ name, className }: { name: string; className?: string }) {
  const paths: Record<string, string> = {
    camera: "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
    image: "M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.5 10a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM21 19H3l6-8 3 4 4-5 5 6",
    file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6",
    edit: "M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z",
  };
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={paths[name] || paths.file} />
    </svg>
  );
}

export function FloatingActionButton({
  onAction,
  className,
}: {
  onAction?: (label: string) => void;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className={cn("relative", className)}>
      <AnimatePresence>
        {open &&
          actions.map((action) => (
            <motion.button
              key={action.label}
              type="button"
              initial={{ opacity: 0, y: 8, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.6 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
              onClick={() => {
                setOpen(false);
                onAction?.(action.label);
              }}
              aria-label={action.label}
              className="flex items-center gap-2 rounded-full bg-white/95 py-1.5 pl-2.5 pr-3.5 shadow-lg ring-1 ring-stone-200 hover:bg-stone-50 dark:bg-stone-800 dark:text-zinc-100 dark:ring-stone-700"
            >
              <ActionSvg name={action.icon} className="text-stone-500 dark:text-zinc-300" />
              <span className="text-xs font-semibold text-stone-700 dark:text-zinc-200">{action.label}</span>
            </motion.button>
          ))}
      </AnimatePresence>
      <motion.button
        type="button"
        animate={{ rotate: open ? 45 : 0 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Menüyü kapat" : "Menüyü aç"}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-900 text-white shadow-lg transition hover:bg-stone-700 dark:bg-white dark:text-black"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </motion.button>
    </div>
  );
}

export default FloatingActionButton;
