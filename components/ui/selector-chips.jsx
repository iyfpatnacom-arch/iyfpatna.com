"use client";

import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Multi-select chips, adapted from 21st.dev "Selector Chips" (HextaUI).
 * Controlled: the parent owns `value`. Fixed chip widths from the original
 * are dropped so long Hindi titles wrap instead of clipping.
 */
export function SelectorChips({ options, value, onToggle, className }) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option) => {
        const on = value.includes(option.id);
        return (
          <motion.button
            key={option.id}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => onToggle(option.id)}
            layout
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className={cn(
              "flex min-h-11 grow items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-start text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              on
                ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/20"
                : "border-input bg-card text-foreground hover:border-primary/40 hover:bg-accent/50"
            )}
          >
            <span className="flex flex-col leading-tight">
              <span>{option.label}</span>
              {option.hint && (
                <span className={cn("text-xs font-normal", on ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {option.hint}
                </span>
              )}
            </span>
            <AnimatePresence initial={false}>
              {on && (
                <motion.svg
                  key="tick"
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 20 20"
                  fill="none"
                  initial={{ scale: 0, opacity: 0, width: 0 }}
                  animate={{ scale: 1, opacity: 1, width: 18 }}
                  exit={{ scale: 0, opacity: 0, width: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 25 }}
                  className="shrink-0"
                >
                  <motion.path
                    d="M5 10.5L9 14.5L15 7.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.25 }}
                  />
                </motion.svg>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}
