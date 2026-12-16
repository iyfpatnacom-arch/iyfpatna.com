import { cn } from "@/lib/utils";

/**
 * The two pieces of iconography this page draws for itself.
 *
 * Kept local rather than added to `Ornaments.jsx` for the same reason
 * `YatraPromoModal` keeps its own mandala: that file is the shared set every
 * page may reach for, and a motif that exists for one page does not belong in
 * it until a second page wants it. Both are plain SVG with no hooks, so this
 * file stays server-rendered.
 */

/**
 * A lotus mandala, for the glow behind the hero.
 *
 * Twelve petals around three rings — the same construction as the Yatra
 * promo's, at a different weight, because the two sit on very different
 * grounds and a single shared component would have had to carry both. It
 * turns once every four minutes under `.animate-mandala`: slow enough that
 * nobody catches it moving, present enough that the hero is never quite
 * static. Holds its first frame under `prefers-reduced-motion`.
 */
export function SevaMandala({ className }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="100" cy="100" r="22" />
      <circle cx="100" cy="100" r="58" />
      <circle cx="100" cy="100" r="88" strokeDasharray="2 7" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d="M100 100 C 116 72, 116 40, 100 12 C 84 40, 84 72, 100 100 Z"
          transform={`rotate(${i * 30} 100 100)`}
        />
      ))}
    </svg>
  );
}

/**
 * A row of lit diyas, which is what a monthly pledge actually pays for.
 *
 * The one literal image on the page, and it earns its place: the first tier is
 * oil and wicks for the lamps offered every evening of the month, so the page
 * shows lamps rather than a stock photograph of a temple. Drawn rather than
 * photographed so it takes the page's own gold through `currentColor`, costs
 * no request, and is the right colour in both themes — a photograph of brass
 * on cream is a photograph of mud on ink.
 *
 * Three lamps rather than one, at three sizes, because a single centred lamp
 * reads as an icon and a row of them reads as an altar. The flames flicker on
 * their own offset clocks via `.animate-diya` (see `globals.css`), which holds
 * still for anyone who has asked for no motion.
 */
export function DiyaRow({ className }) {
  return (
    <div
      className={cn("flex items-end justify-center gap-3 sm:gap-5", className)}
      aria-hidden="true"
    >
      <Diya className="w-10 text-brand-gold-deep/80 sm:w-12 dark:text-brand-gold/80" delay="0.9s" />
      <Diya className="w-14 text-brand-gold-deep sm:w-20 dark:text-brand-gold" />
      <Diya className="w-10 text-brand-gold-deep/80 sm:w-12 dark:text-brand-gold/80" delay="1.7s" />
    </div>
  );
}

/**
 * One lamp.
 *
 * A near-copy of `components/gita/Diya.jsx`, which is a deliberate choice and
 * not an oversight: that one is sized and weighted for the festival poster's
 * dark stage, and this one takes a flicker `delay` so a row of three does not
 * pulse in unison — three lamps breathing together look mechanical, which is
 * the one thing a flame must never look. Sharing it would have meant adding a
 * prop to the poster's lamp for a page it knows nothing about.
 */
function Diya({ className, delay }) {
  return (
    <svg
      viewBox="0 0 64 56"
      className={className}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Glow behind the flame. */}
      <ellipse cx="32" cy="18" rx="13" ry="16" fill="currentColor" opacity="0.14" />

      {/* Flame: an outer tongue and a hotter core. */}
      <g className="animate-diya" style={delay ? { animationDelay: delay } : undefined}>
        <path
          d="M32 4c4.2 4.6 6.4 8.3 6.4 11.6 0 3.9-2.9 6.9-6.4 6.9s-6.4-3-6.4-6.9C25.6 12.3 27.8 8.6 32 4Z"
          fill="currentColor"
        />
        <path
          d="M32 11.5c2 2.3 3 4.2 3 5.8 0 1.9-1.3 3.3-3 3.3s-3-1.4-3-3.3c0-1.6 1-3.5 3-5.8Z"
          fill="#FFF7E6"
          opacity="0.85"
        />
      </g>

      {/* Wick. */}
      <path d="M32 22.5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />

      {/* The lamp: a shallow bowl with a pinched lip and a foot. */}
      <path d="M10 31h44c0 9.4-9.8 17-22 17s-22-7.6-22-17Z" fill="currentColor" opacity="0.9" />
      <path
        d="M10 31h44"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M24 48.5h16c0 2-3.6 3.5-8 3.5s-8-1.5-8-3.5Z"
        fill="currentColor"
        opacity="0.55"
      />
    </svg>
  );
}
