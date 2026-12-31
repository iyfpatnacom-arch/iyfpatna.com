"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/playground/haptics";

/**
 * A button that becomes its own progress, and optionally has to be held.
 *
 * Two behaviours in one component because they are two halves of the same
 * moment. The hold is the question — "did you mean this?" — and the fill, the
 * spinner and the tick are the answer, drawn in the place the thumb is already
 * resting. Splitting them would mean two components that always appear
 * together and have to agree about state.
 *
 * `holdMs` of 0, the default, is an ordinary button that still reports its own
 * progress. Give it a duration and it will not fire until the press has lasted
 * that long; letting go early cancels, and the fill retreats to show that it
 * did. That friction is only ever worth it on something that spends money.
 *
 * `onAction` may be async, and what it resolves decides where the button ends
 * up: anything but the two words below means done, and the tick is drawn.
 * `false` — or a throw — returns it to idle so the caller can show the error
 * its own way; this component does not guess at error copy. `"busy"` leaves it
 * spinning, which is what a gateway redirect wants: the browser is already
 * leaving, and a tick followed by a page change would claim the payment had
 * gone through before anyone had seen a gateway.
 *
 * Pass `stage` instead of `onAction` where a form already owns the state — a
 * react-hook-form submit button has to be a real `type="submit"` so that Enter
 * in the last field still sends the form, and in that case the form, not this
 * button, knows when it is busy. Controlled, it is only the drawing.
 */
export function ProgressButton({
  onAction,
  stage: controlledStage,
  type = "button",
  holdMs = 0,
  busyLabel,
  doneLabel,
  holdHint,
  children,
  className,
  disabled,
  ...rest
}) {
  const still = useReducedMotion();
  /* idle → holding → busy → done. `holding` only exists when holdMs > 0. */
  const [ownStage, setOwnStage] = useState("idle");
  const controlled = controlledStage !== undefined;
  const stage = controlled ? controlledStage : ownStage;
  const timer = useRef(null);
  const alive = useRef(true);
  /* Key repeat fires keydown over and over while a key is held; without this
     the hold would restart its timer forever and never complete. */
  const keyDown = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const run = useCallback(async () => {
    clearTimeout(timer.current);
    setOwnStage("busy");
    try {
      const result = await onAction?.();
      if (!alive.current) return;
      if (result === false) {
        setOwnStage("idle");
        return;
      }
      if (result === "busy") return;
      haptic("confirm");
      setOwnStage("done");
    } catch {
      if (alive.current) setOwnStage("idle");
    }
  }, [onAction]);

  const startHold = useCallback(() => {
    if (stage !== "idle" || disabled) return;
    haptic("bead");
    setOwnStage("holding");
    timer.current = setTimeout(run, holdMs);
  }, [stage, disabled, holdMs, run]);

  const cancelHold = useCallback(() => {
    clearTimeout(timer.current);
    /* Only a hold in progress is cancellable. Once `run` has been reached the
       action is away and a lifted finger must not undo it. */
    setOwnStage((current) => (current === "holding" ? "idle" : current));
  }, []);

  const held = holdMs > 0;
  const busy = stage === "busy";
  const done = stage === "done";

  /* A controlled button is drawing someone else's state: it must not run an
     action of its own, and a submit button must keep its default click. */
  const pointerProps = controlled
    ? {}
    : held
    ? {
        onPointerDown: startHold,
        onPointerUp: cancelHold,
        onPointerLeave: cancelHold,
        onPointerCancel: cancelHold,
        /* Without this the browser may start a text selection or a long-press
           menu over the button and swallow the matching pointerup. */
        onContextMenu: (event) => event.preventDefault(),
        onKeyDown: (event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (keyDown.current) return;
          keyDown.current = true;
          startHold();
        },
        onKeyUp: (event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          keyDown.current = false;
          cancelHold();
        },
        onBlur: () => {
          keyDown.current = false;
          cancelHold();
        },
      }
    : { onClick: run };

  return (
    <Button
      type={type}
      disabled={disabled || busy || done}
      aria-busy={busy || undefined}
      /* The hold is a rule of the control, not decoration, so it is announced
         rather than left to be discovered by a finger that gives up at 400ms. */
      aria-description={held && stage === "idle" ? holdHint : undefined}
      className={cn("relative overflow-hidden touch-none", className)}
      {...pointerProps}
      {...rest}
    >
      {/* The fill. `transform` only, so holding costs no layout. */}
      {held && (
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={{ scaleX: stage === "holding" || busy || done ? 1 : 0 }}
          transition={
            stage === "holding"
              ? { duration: holdMs / 1000, ease: "linear" }
              : { duration: 0.18, ease: "easeOut" }
          }
          className="absolute inset-0 origin-left bg-white/25"
        />
      )}

      <span className="relative inline-flex items-center justify-center gap-2">
        <AnimatePresence mode="wait" initial={false}>
          {done ? (
            <motion.span
              key="done"
              initial={still ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2"
            >
              <Tick still={still} />
              {doneLabel}
            </motion.span>
          ) : busy ? (
            <motion.span
              key="busy"
              initial={still ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="inline-flex items-center gap-2"
            >
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              {busyLabel}
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={still ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="inline-flex items-center gap-2"
            >
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </Button>
  );
}

/** A checkmark drawn rather than popped, so the end of the action has a shape. */
function Tick({ still }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <motion.path
        d="M4.5 12.5L9.5 17.5L19.5 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={still ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}
