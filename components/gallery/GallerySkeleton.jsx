import { Skeleton } from "@/components/ui/skeleton";

/**
 * Aspect ratios, not fixed heights.
 *
 * The grid is masonry and every real card is sized by its photograph's own
 * ratio, so a placeholder built from `h-56` matches at one column width and
 * misses at every other — and the handoff from grey to photographs becomes a
 * reflow. These are the shapes a temple gallery is actually made of: portraits
 * of deities, wide shots of a hall, the odd square from a phone.
 */
const RATIOS = ["4/5", "3/2", "1/1", "4/3", "2/3", "16/10", "5/4", "3/4"];

export function GalleryGridSkeleton({ count = 12 }) {
  return (
    <div className="mt-10 columns-2 gap-3 sm:gap-4 md:columns-3 lg:columns-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        /* The same border, radius and margins as a real tile, so only the fill
           changes when the photographs arrive. */
        <div
          key={i}
          className="mb-3 w-full break-inside-avoid overflow-hidden rounded-xl border border-border sm:mb-4"
        >
          <Skeleton
            className="w-full rounded-none"
            style={{ aspectRatio: RATIOS[i % RATIOS.length] }}
          />
        </div>
      ))}
    </div>
  );
}

export function GalleryPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-4 h-9 w-3/4 max-w-md" />
      <Skeleton className="mt-5 h-4 w-full max-w-2xl" />
      <Skeleton className="mt-2 h-4 w-2/3 max-w-lg" />
      <GalleryGridSkeleton />
    </div>
  );
}
