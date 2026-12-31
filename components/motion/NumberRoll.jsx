"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * A number that rolls only the characters that actually changed.
 *
 * ₹500 → ₹1,500 should not throw the whole amount over; the rupee sign and the
 * "500" are still true, and animating them says they changed when they did
 * not. So every character is its own slot keyed by position and value: a slot
 * whose value is unchanged keeps its key, React keeps the node, and nothing
 * moves. Only the digits that differ are swapped, and they roll in the
 * direction the number went — up when it grew.
 *
 * Reading order is the reason for the hidden twin: a screen reader walking
 * twenty absolutely positioned spans would announce an amount one character at
 * a time, and mid-roll it would read a number that was never true. The
 * animated row is hidden from the tree and a plain string carries the value.
 *
 * `format` must be stable for a given value — pass the same formatter the rest
 * of the page uses, or the slots will churn on every render.
 */
export function NumberRoll({ value, format = (input) => String(input), className }) {
  const still = useReducedMotion();
  const text = format(value);

  /* Which way the number went, worked out during the render that shows it —
     an effect would land a frame late and roll the first change backwards.
     This is React's "adjust state while rendering" pattern: the extra pass is
     immediate and nothing below it has drawn yet. */
  const [previous, setPrevious] = useState(value);
  const [up, setUp] = useState(true);
  if (previous !== value) {
    setUp(value >= previous);
    setPrevious(value);
  }

  const distance = up ? "-100%" : "100%";

  return (
    <span className={cn("inline-flex tabular-nums", className)}>
      <span className="sr-only">{text}</span>

      <span aria-hidden="true" className="inline-flex">
        {Array.from(text).map((character, index) => (
          <span
            key={index}
            className="relative inline-flex justify-center overflow-hidden"
            /* The slot holds its own width so the row does not jitter while a
               digit is mid-roll and two glyphs are briefly stacked. */
            style={{ minWidth: character === "," || character === "." ? "0.28em" : undefined }}
          >
            {/* Keyed by value, so an unchanged character is the same node and
                simply does not animate. */}
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={`${index}-${character}`}
                initial={still ? false : { y: distance, opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                exit={still ? { opacity: 0 } : { y: up ? "100%" : "-100%", opacity: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.6 }}
                className="inline-block"
              >
                {character}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
      </span>
    </span>
  );
}
