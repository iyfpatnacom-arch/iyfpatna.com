"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/* lucide's heart, so the filled state and the rest of the site's icons are the
   same drawing. */
const HEART =
  "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

/* A band with a wavy top edge, wider than the icon on both sides so it can
   slide sideways without its ends ever showing. Everything below the crest is
   solid, so raising it fills the heart. */
const WAVE =
  "M-12 4 Q -8 0 -4 4 T 4 4 T 12 4 T 20 4 T 28 4 T 36 4 V 34 H -12 Z";

/**
 * A heart that fills from the bottom like a glass, then bounces once.
 *
 * The fill is a wave rising inside the heart's own outline used as a clip, not
 * an opacity fade or a second filled icon swapped in — liquid is the whole
 * idea, and it needs a surface that is visibly a surface. The wave drifts
 * sideways while it rises so the crest is never a static bump.
 *
 * The bounce is one overshoot and a settle. Anything more reads as a toy, and
 * this sits beside a photograph of a deity.
 *
 * Emptying is deliberately plainer than filling: the liquid drops back without
 * the bounce, because undoing something should not be as loud as doing it.
 */
export function LiquidHeart({ filled, className }) {
  const clip = useId();
  const still = useReducedMotion();

  return (
    <motion.svg
      viewBox="0 0 24 24"
      className={cn("size-6 overflow-visible", className)}
      aria-hidden="true"
      animate={
        still || !filled ? { scale: 1 } : { scale: [1, 1.22, 0.95, 1.02, 1] }
      }
      transition={{ duration: 0.52, times: [0, 0.45, 0.68, 0.85, 1], ease: "easeOut" }}
    >
      <defs>
        <clipPath id={clip}>
          <path d={HEART} />
        </clipPath>
      </defs>

      {/* The outline is always there, so an empty heart is still a heart. */}
      <path
        d={HEART}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      <g clipPath={`url(#${clip})`}>
        <motion.g
          initial={false}
          /* 26 puts the crest below the heart's lowest point; -3 puts it above
             the top, so the fill reads as complete rather than nearly. */
          animate={{ y: filled ? -3 : 26 }}
          transition={
            still
              ? { duration: 0 }
              : filled
                ? { type: "spring", stiffness: 180, damping: 18, mass: 0.9 }
                : { duration: 0.28, ease: "easeIn" }
          }
        >
          {/* The slosh: a slow sideways drift, only while there is liquid to
              slosh. Its ends are off-canvas, so nothing shows at the turn. */}
          <motion.path
            d={WAVE}
            fill="currentColor"
            animate={still || !filled ? { x: 0 } : { x: [-8, 0, -8] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.g>
      </g>
    </motion.svg>
  );
}
