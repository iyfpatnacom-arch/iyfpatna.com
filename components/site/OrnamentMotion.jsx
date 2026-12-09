"use client";

import { useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Petal } from "@/components/site/Ornaments";
import { cn } from "@/lib/utils";

/**
 * Motion for the ornament set. Kept apart from `Ornaments.jsx` on purpose:
 * that file is plain SVG with no hooks, so it stays server-rendered on every
 * page that only wants a static lotus. Only the pages that actually animate
 * something pull framer-motion into their bundle.
 *
 * Everything here answers `prefers-reduced-motion` by rendering the still
 * version — not a slower one. Someone who asks for no motion is often asking
 * because motion makes them ill, and a gentle version of the thing is still
 * the thing.
 */

/* ------------------------------------------------------------ pushpa-varsha

   The flower shower. Pushpa-varsha is a real offering — flowers rained over
   the deity during arati — and this is the darshan photograph's version of it.

   Three details do the work, and the animation looks like falling cellophane
   without any one of them:

     - the sway runs on its own clock, about 2.3 cycles per fall, so a petal
       drifts side to side out of step with its own descent instead of tracing
       a tidy sine wave down the frame;
     - every petal turns on two axes at once, and the `rotateY` flip is what
       makes it flash edge-on and vanish for a moment the way a real petal
       catches light;
     - no two petals share a duration, so the set never falls into a pattern.
       The numbers below are deliberately not round.

   The vertical travel is a percentage of each petal's own full-height track,
   not of the frame, which is why the wrapper is `top-0 bottom-0` and the petal
   is drawn at the top of it. That is the whole reason this needs no measuring
   and no resize listener: `-6%` to `104%` is always exactly one frame-height
   of travel, at any breakpoint.
*/
const NEVER_CHANGES = () => () => {};
const ON_CLIENT = () => true;
const ON_SERVER = () => false;

const PETALS = [
  { left: 4, size: 13, fall: 11.3, delay: 0, sway: 17, spin: 14, flip: 5.2, tone: "rose", peak: 0.7 },
  { left: 13, size: 9, fall: 8.6, delay: 2.4, sway: 11, spin: -9.5, flip: 3.6, tone: "marigold", peak: 0.55 },
  { left: 22, size: 15, fall: 13.1, delay: 5.1, sway: 21, spin: 17, flip: 6.1, tone: "cream", peak: 0.62 },
  { left: 29, size: 10, fall: 9.7, delay: 1.1, sway: 13, spin: -11, flip: 4.3, tone: "rose", peak: 0.5 },
  { left: 38, size: 12, fall: 12.4, delay: 6.8, sway: 18, spin: 12.5, flip: 5.7, tone: "marigold", peak: 0.66 },
  { left: 46, size: 8, fall: 7.9, delay: 3.3, sway: 9, spin: -8.2, flip: 3.1, tone: "cream", peak: 0.45 },
  { left: 54, size: 14, fall: 10.6, delay: 0.7, sway: 19, spin: 15.5, flip: 4.8, tone: "rose", peak: 0.68 },
  { left: 62, size: 11, fall: 13.8, delay: 4.6, sway: 15, spin: -13, flip: 6.4, tone: "marigold", peak: 0.52 },
  { left: 70, size: 9, fall: 8.2, delay: 7.5, sway: 12, spin: 10, flip: 3.4, tone: "cream", peak: 0.58 },
  { left: 78, size: 13, fall: 11.9, delay: 2.9, sway: 20, spin: -16, flip: 5.5, tone: "rose", peak: 0.64 },
  { left: 85, size: 10, fall: 9.1, delay: 5.8, sway: 14, spin: 11.8, flip: 4.1, tone: "marigold", peak: 0.48 },
  { left: 93, size: 12, fall: 12.7, delay: 1.8, sway: 16, spin: -14.5, flip: 5.9, tone: "cream", peak: 0.6 },
];

export function PushpaVarsha({ className }) {
  /* The shower runs on its own from the moment it mounts — no scroll trigger,
     no parallax, no intersection gate. It is an offering, not a reward for
     scrolling.

     The hydration flag is not a delay for its own sake. `useReducedMotion`
     reads the media query on the client's first render and cannot read it on
     the server, so branching on it directly would render petals into the HTML
     and then tear them out during hydration for exactly the people who asked
     for no motion. `useSyncExternalStore` with a server snapshot of `false` is
     the sanctioned way to say "client only": both passes agree, and a
     reduced-motion visitor never starts the loop at all rather than running it
     behind `display: none`. */
  const hydrated = useSyncExternalStore(NEVER_CHANGES, ON_CLIENT, ON_SERVER);
  const still = useReducedMotion();

  if (!hydrated || still) return null;

  return (
    <div
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{ perspective: 620 }}
      aria-hidden="true"
    >
      {PETALS.map((p) => (
        <motion.span
          key={p.left}
          className="absolute top-0 bottom-0 block"
          style={{ left: `${p.left}%`, width: p.size }}
          initial={{ y: "-6%", opacity: 0 }}
          animate={{
            y: ["-6%", "104%"],
            x: [0, p.sway, -p.sway * 0.6, p.sway * 0.35, 0],
            opacity: [0, p.peak, p.peak, 0],
          }}
          transition={{
            y: {
              duration: p.fall,
              delay: p.delay,
              repeat: Infinity,
              ease: "linear",
            },
            x: {
              duration: p.fall / 2.3,
              delay: p.delay,
              repeat: Infinity,
              ease: "easeInOut",
            },
            opacity: {
              duration: p.fall,
              delay: p.delay,
              repeat: Infinity,
              times: [0, 0.14, 0.8, 1],
              ease: "linear",
            },
          }}
        >
          {/* The turn lives on the inner element. On the wrapper it would
              swing the petal through an arc the height of the frame. */}
          <motion.span
            className="block"
            style={{ width: p.size, height: p.size * 1.35 }}
            animate={{ rotate: [0, p.spin > 0 ? 360 : -360], rotateY: [0, 360] }}
            transition={{
              rotate: {
                duration: Math.abs(p.spin),
                repeat: Infinity,
                ease: "linear",
              },
              rotateY: {
                duration: p.flip,
                repeat: Infinity,
                ease: "linear",
              },
            }}
          >
            <Petal tone={p.tone} />
          </motion.span>
        </motion.span>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------- sway

   A breath of air through the vines. One and a half degrees over nine
   seconds, pivoting at the stem end so the branch bends rather than the whole
   drawing sliding about — a spray that rotates around its own middle looks
   like a windmill, not a plant.

   `delay` is there so two sprays in the same corner never swing together. */
export function Sway({
  children,
  className,
  origin = "top left",
  amount = 1.5,
  duration = 9,
  delay = 0,
}) {
  const still = useReducedMotion();

  if (still) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      style={{ transformOrigin: origin }}
      animate={{ rotate: [-amount, amount, -amount] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ reveal

   The lotus rules draw themselves in as they come up the screen. Once only,
   and 10px of travel — enough that the eye catches the ornament arriving,
   not so much that the page appears to assemble itself.
*/
export function Reveal({ children, className, delay = 0 }) {
  const still = useReducedMotion();

  if (still) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.65, delay, ease: [0.22, 0.61, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
