"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/playground/haptics";
import { sevaMeta } from "./seva-icons";

/**
 * The twenty-two sevas, as the poster's grid.
 *
 * Not `SelectorChips`, which is this codebase's multi-select and is used for
 * the three or four options it was built for. At twenty-two a row of text
 * pills becomes a paragraph to be read rather than a grid to be scanned, and
 * the thing in the volunteer's hand is a grid — so the tile keeps the poster's
 * shape, its icon and its colour family, and the eye lands in the same place
 * on screen as it did on paper.
 *
 * A checkbox group, not a listbox: `role="group"` over native-semantics
 * buttons each carrying `aria-pressed`, so a screen reader hears twenty-two
 * independent toggles, which is what they are.
 *
 * Each tap gives the same haptic detent the counting tools use. It is an
 * enhancement: every iPhone ignores it, and nothing here depends on it.
 */
export function SevaCategoryPicker({ options, value, onToggle, describedBy }) {
  const still = useReducedMotion();

  return (
    <div
      role="group"
      aria-describedby={describedBy}
      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
    >
      {options.map((option) => {
        const { Icon, tone } = sevaMeta(option.id);
        const on = value.includes(option.id);

        return (
          <motion.button
            key={option.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              haptic("bead");
              onToggle(option.id);
            }}
            whileTap={still ? undefined : { scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className={cn(
              "relative flex min-h-24 flex-col items-center justify-start gap-2 rounded-2xl border p-3 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              on
                ? "border-primary bg-primary/10 shadow-sm shadow-primary/10"
                : "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
            )}
          >
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl transition-transform",
                tone,
                on && "scale-105",
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
            </span>

            <span
              className={cn(
                "text-[12px] leading-tight font-medium text-balance",
                on ? "text-primary" : "text-foreground/80",
              )}
            >
              {option.label}
            </span>

            {/* The tick rides in the corner rather than replacing the icon, so
                the tile a volunteer is looking for stays the tile they picked. */}
            <AnimatePresence initial={false}>
              {on && (
                <motion.span
                  key="tick"
                  aria-hidden="true"
                  initial={still ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={still ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 24 }}
                  className="absolute end-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"
                >
                  <Check className="size-3" strokeWidth={3} />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}
