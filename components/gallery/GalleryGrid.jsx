"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { loaderFor } from "@/lib/imagekit-loader";
import { LiquidHeart } from "@/components/motion/LiquidHeart";
import { haptic } from "@/lib/playground/haptics";

/**
 * Photographs this visitor has kept, in their own browser.
 *
 * Local on purpose: there are no accounts on this site, and a heart that
 * quietly posted to a server would be collecting something nobody agreed to.
 * It is a bookmark, not a public like — there is no count, and nothing here
 * leaves the device.
 *
 * Read in an effect rather than during the first render, so the server's HTML
 * and the browser's first paint agree and React does not throw away the tree.
 */
const FAVOURITES_KEY = "iyf:gallery:favourites";

/* One array shared by every reader, so `useSyncExternalStore` is handed the
   same reference until the data really changes — returning a fresh `[]` each
   time would spin React in a render loop. */
const NO_FAVOURITES = [];
let cache = { raw: null, value: NO_FAVOURITES };
const listeners = new Set();

function readFavourites() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(FAVOURITES_KEY);
  } catch {
    /* Private mode, or storage switched off. A lost bookmark list is not
       worth a broken gallery. */
  }
  if (raw !== cache.raw) {
    let value = NO_FAVOURITES;
    try {
      const parsed = JSON.parse(raw ?? "null");
      /* Anything could be sitting under this key — another app on the same
         origin, or our own older shape. Only an array of strings is ours. */
      if (Array.isArray(parsed)) value = parsed.filter((id) => typeof id === "string");
    } catch {}
    cache = { raw, value };
  }
  return cache.value;
}

function subscribe(onChange) {
  listeners.add(onChange);
  /* Another tab of the same gallery is still this visitor. */
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Nothing is favourited until the browser has been asked, which is the truth
    the server can state: it has no idea what is in this person's storage. */
const serverSnapshot = () => NO_FAVOURITES;

function useFavourites() {
  const ids = useSyncExternalStore(subscribe, readFavourites, serverSnapshot);

  const toggle = useCallback((id) => {
    const current = readFavourites();
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    try {
      window.localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next));
    } catch {}
    for (const listener of listeners) listener();
  }, []);

  return [ids, toggle];
}

const srcOf = (item) => item.src ?? item.image;

/* One id per photograph, shared by its tile in the grid and its full-screen
   copy, which is what lets the one morph into the other. It has to be stable
   across both mounts, so it is derived from the row rather than the index —
   an index would re-point at a different photo as soon as the list changed. */
const layoutIdOf = (item) => `gallery-photo-${item._id ?? item.id ?? srcOf(item)}`;

/**
 * A photograph that holds its space with a pulsing placeholder and fades in
 * once decoded, so the grid is stable from the first paint.
 */
function Photo({ item, alt, sizes, eager, className }) {
  const [loaded, setLoaded] = useState(false);
  const width = item.width ?? 900;
  const height = item.height ?? 700;

  return (
    <span
      className={cn("relative block overflow-hidden", !loaded && "animate-pulse bg-muted")}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <Image
        src={srcOf(item)}
        loader={loaderFor(srcOf(item))}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        onLoad={() => setLoaded(true)}
        className={cn(
          "h-full w-full object-cover transition-opacity duration-500",
          loaded ? "opacity-100" : "opacity-0",
          className,
        )}
      />
    </span>
  );
}

/**
 * Masonry gallery with a full-screen lightbox.
 *
 * Each entry carries its intrinsic width and height, which is what lets the
 * columns reserve the right space before anything loads, so the masonry does
 * not reflow as images arrive. Accepts both shapes in play: `{src}` from the
 * config list and `{image}` from a database row.
 */
export function GalleryGrid({ items }) {
  const locale = useLocale();
  const t = useTranslations("gallery");
  const [index, setIndex] = useState(null);
  const [favourites, toggleFavourite] = useFavourites();

  const captionOf = (item) =>
    typeof item.caption === "string" ? item.caption : item.caption?.[locale];

  const still = useReducedMotion();

  return (
    <>
      {/* The handoff from the skeleton: same columns, same gaps, same card
          shape, so nothing jumps — only the grey becomes photographs. 200ms
          is long enough to read as a change and short enough not to feel like
          a second load. */}
      <motion.div
        initial={still ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="mt-10 columns-2 gap-3 sm:gap-4 md:columns-3 lg:columns-4"
      >
        {items.map((item, i) => {
          const caption = captionOf(item);
          const width = item.width ?? 900;
          const height = item.height ?? 700;
          /* While this photo is the one open, its tile stands empty and keeps
             the column's height. Two live elements cannot share a layout id —
             the morph needs exactly one source and one destination. */
          const lifted = index === i;

          return (
            <button
              key={item._id ?? item.id ?? srcOf(item)}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={caption || t("open_image")}
              className="group mb-3 block w-full break-inside-avoid overflow-hidden rounded-xl border border-border transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:mb-4"
            >
              {lifted ? (
                <span
                  aria-hidden="true"
                  className="block w-full bg-muted/60"
                  style={{ aspectRatio: `${width} / ${height}` }}
                />
              ) : (
                <motion.span layoutId={layoutIdOf(item)} className="block">
                  <Photo
                    item={item}
                    alt={caption ?? ""}
                    sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                    eager={i < 4}
                    className="transition-[opacity,transform] duration-500 group-hover:scale-[1.03]"
                  />
                </motion.span>
              )}
            </button>
          );
        })}
      </motion.div>

      <Lightbox
        items={items}
        index={index}
        onIndexChange={setIndex}
        captionOf={captionOf}
        favourites={favourites}
        onToggleFavourite={toggleFavourite}
      />
    </>
  );
}

function Lightbox({
  items,
  index,
  onIndexChange,
  captionOf,
  favourites,
  onToggleFavourite,
}) {
  const t = useTranslations("gallery");
  const still = useReducedMotion();
  const open = index !== null;
  const active = open ? items[index] : null;
  const count = items.length;
  const [loadedSrc, setLoadedSrc] = useState(null);
  const loading = !active || loadedSrc !== srcOf(active);

  const go = useCallback(
    (step) => onIndexChange((i) => (i === null ? i : (i + step + count) % count)),
    [count, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  // Warm the neighbours so swiping feels instant.
  useEffect(() => {
    if (!open || count < 2) return;
    for (const step of [1, -1]) {
      const item = items[(index + step + count) % count];
      const loader = loaderFor(srcOf(item));
      const img = new window.Image();
      img.src = loader ? loader({ src: srcOf(item), width: 1080 }) : srcOf(item);
    }
  }, [open, index, items, count]);

  /* The tilt is driven by how fast the finger is moving, not by how far it has
     got: `x` is the drag position, its velocity is mapped to a few degrees of
     lean, and the spring brings it back to flat the moment the finger stops.
     A flick therefore leans further than a slow drag of the same distance,
     which is the whole point — the photo has weight. */
  const x = useMotionValue(0);
  const xVelocity = useVelocity(x);
  const lean = useTransform(xVelocity, [-1800, 0, 1800], [10, 0, -10], {
    clamp: true,
  });
  const tilt = useSpring(lean, { stiffness: 240, damping: 26, mass: 0.6 });

  const onDragEnd = (_event, info) => {
    const { offset, velocity } = info;
    /* A flick counts even when it barely moved, so the gesture does not need
       to cross the screen on a 6-inch phone. */
    if (Math.abs(offset.x) > Math.abs(offset.y)) {
      if (offset.x < -60 || velocity.x < -500) go(1);
      else if (offset.x > 60 || velocity.x > 500) go(-1);
    } else if (offset.y > 100 || velocity.y > 600) {
      onIndexChange(null);
    }
  };

  const caption = active ? captionOf(active) : null;
  const favouriteId = active ? layoutIdOf(active) : null;
  const favourited = Boolean(favouriteId && favourites.includes(favouriteId));
  const navButton =
    "grid size-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onIndexChange(null)}>
      <DialogContent
        showCloseButton={false}
        className="inset-0 top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-black/95 p-0 text-white ring-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{caption || t("open_image")}</DialogTitle>

        {active && (
          <>
            <div className="flex shrink-0 items-center justify-between px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
              <span className="text-sm text-white/70 tabular-nums">
                {index + 1} / {count}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptic("bead");
                    onToggleFavourite(favouriteId);
                  }}
                  aria-pressed={favourited}
                  aria-label={t(favourited ? "unfavourite_image" : "favourite_image")}
                  className={cn(navButton, favourited && "text-rose-400")}
                >
                  <LiquidHeart filled={favourited} className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onIndexChange(null)}
                  aria-label={t("close_image")}
                  className={navButton}
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16">
              {loading && (
                <Loader2
                  className="absolute size-8 animate-spin text-white/60"
                  aria-hidden="true"
                />
              )}
              {/* Two elements, deliberately: the drag transform lives on the
                  outer one and the shared-element projection on the inner, so
                  framer-motion is never asked to own one element's transform
                  for two purposes at once. */}
              <motion.div
                drag
                dragDirectionLock
                dragSnapToOrigin
                dragElastic={0.18}
                dragMomentum={false}
                onDragEnd={onDragEnd}
                style={{ x, rotate: still ? 0 : tilt }}
                className="flex max-h-full min-h-0 touch-none items-center justify-center"
              >
                <motion.div layoutId={layoutIdOf(active)} className="flex min-h-0">
                  <Image
                    key={srcOf(active)}
                    src={srcOf(active)}
                    loader={loaderFor(srcOf(active))}
                    alt={caption ?? ""}
                    width={active.width ?? 1600}
                    height={active.height ?? 1200}
                    sizes="(min-width: 1024px) 80vw, 100vw"
                    loading="eager"
                    onLoad={() => setLoadedSrc(srcOf(active))}
                    className={cn(
                      "h-auto max-h-full w-auto max-w-full rounded-lg object-contain transition-opacity duration-300 select-none",
                      loading ? "opacity-0" : "opacity-100",
                    )}
                    draggable={false}
                  />
                </motion.div>
              </motion.div>

              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    aria-label={t("previous_image")}
                    className={cn(navButton, "absolute left-3 hidden sm:grid")}
                  >
                    <ChevronLeft className="size-6" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    aria-label={t("next_image")}
                    className={cn(navButton, "absolute right-3 hidden sm:grid")}
                  >
                    <ChevronRight className="size-6" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
              {count > 1 ? (
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={t("previous_image")}
                  className={cn(navButton, "sm:invisible")}
                >
                  <ChevronLeft className="size-6" aria-hidden="true" />
                </button>
              ) : (
                <span />
              )}
              <p className="line-clamp-2 flex-1 text-center text-sm text-white/80">
                {caption}
              </p>
              {count > 1 ? (
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={t("next_image")}
                  className={cn(navButton, "sm:invisible")}
                >
                  <ChevronRight className="size-6" aria-hidden="true" />
                </button>
              ) : (
                <span />
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
