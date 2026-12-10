import { cn } from "@/lib/utils";

/**
 * The site's devotional ornament set.
 *
 * Six motifs, drawn in the palette the posters themselves use — sage leaves,
 * rose blossoms with gold hearts, a gold arch — rather than in a single tint
 * of the brand colour. They come from the same vocabulary a Vrindavan pichwai
 * or a temple invitation card uses: a cusped arch over the deity, lotuses
 * along the base, flowering vines down the corners, a scalloped lip on the
 * plinth.
 *
 * Colour is the reason these are placed as carefully as they are. A green-and-
 * pink spray carries far more weight than the same spray in 10% gold, so each
 * one is used once or twice per page, in the margins of the layout rather than
 * inside the content, and held below full strength. Decoration that earns its
 * place by being noticed second, after the thing it frames.
 *
 * Every one is `aria-hidden` — none of them says anything a screen reader
 * needs — and nothing here is an image file or an animation: a few hundred
 * bytes of inline path data that scale to any size and re-colour themselves in
 * dark mode through the tokens.
 */

/* --------------------------------------------------------------------- leaf

   One leaf, with its midrib. Also the unit the vine is built from, which is
   why the shape is drawn around a (0,0) origin at its stem end — <VineSpray>
   places the same path by transform. */
export function Leaf({ className, ...props }) {
  return (
    <svg
      viewBox="0 0 20 12"
      className={cn("size-3", className)}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M1 6c4.5-5.4 13.5-5.4 18 0-4.5 5.4-13.5 5.4-18 0Z"
        className="fill-leaf stroke-leaf-deep"
        fillOpacity="0.85"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M2 6h16"
        className="stroke-leaf-deep"
        strokeWidth="0.9"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
    </svg>
  );
}

/* ----------------------------------------------------------------- blossom

   Five petals round a gold heart. `tone` picks which of the poster's two
   flowers it is: the rose one that repeats down the vines, or the cream one
   with pink edges that breaks them up. Alternating the two is what stops a
   spray reading as a repeated stamp. */
function BlossomPetals({ tone = "rose" }) {
  const cream = tone === "cream";
  return (
    <>
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy="-4.3"
          rx="2.3"
          ry="3.5"
          transform={`rotate(${deg})`}
          className={cn(
            "stroke-blossom-deep",
            /* `brand-cream`, not `card`: --card is a translucent white in the
               dark theme, which would have left these petals invisible there.
               A cream flower wants a fixed pale value in both themes. */
            cream ? "fill-brand-cream" : "fill-blossom"
          )}
          fillOpacity={cream ? "0.92" : "0.8"}
          strokeWidth="0.7"
          strokeOpacity={cream ? "0.75" : "0.55"}
        />
      ))}
      <circle cx="0" cy="0" r="1.6" className="fill-blossom-heart" />
    </>
  );
}

export function Blossom({ className, tone = "rose", ...props }) {
  return (
    <svg
      viewBox="-9 -9 18 18"
      className={cn("size-3", className)}
      aria-hidden="true"
      {...props}
    >
      <BlossomPetals tone={tone} />
    </svg>
  );
}

/* ------------------------------------------------------------------- petal

   A single loose petal, for the shower. Narrow at the stem end and round at
   the tip, with a faint midline down it — that line is what tells the eye
   which way the petal is facing as it turns over, and without it a tumbling
   petal reads as a flat lozenge.

   Three tones, because a shower of one colour looks printed: rose and cream
   from the vines, and marigold, which is what actually gets thrown in a
   temple. */
const PETAL_TONES = {
  rose: "fill-blossom stroke-blossom-deep",
  cream: "fill-brand-cream stroke-blossom-deep",
  marigold: "fill-brand-gold-light stroke-brand-gold-deep",
};

export function Petal({ className, tone = "rose", ...props }) {
  return (
    <svg
      viewBox="0 0 12 16"
      className={cn("size-full", className)}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6 .8C3.1 3.3 1.3 7.3 1.9 10.8 2.4 13.9 4.1 15.3 6 15.3s3.6-1.4 4.1-4.5C10.7 7.3 8.9 3.3 6 .8Z"
        className={PETAL_TONES[tone] ?? PETAL_TONES.rose}
        strokeWidth="0.7"
        strokeOpacity="0.45"
        strokeLinejoin="round"
      />
      <path
        d="M6 2.6c-.7 3.5-.8 8.1 0 12"
        className={PETAL_TONES[tone] ?? PETAL_TONES.rose}
        fill="none"
        strokeWidth="0.6"
        strokeOpacity="0.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* -------------------------------------------------------------------- lotus

   The flower the poster repeats along its base, and the one Vaishnava motif
   that still reads at 16px. Filled now rather than drawn open: at this size a
   hairline outline in pink disappears, where a soft fill with a darker edge
   holds its shape. Petals are stacked back to front — outer, mid, centre — so
   the overlaps fall the way they do on a real flower, and the gold heart sits
   where all five meet. */
export function Lotus({ className, ...props }) {
  return (
    <svg
      viewBox="0 0 24 16"
      className={cn("size-4", className)}
      aria-hidden="true"
      {...props}
    >
      <g
        className="stroke-blossom-deep"
        strokeWidth="0.9"
        strokeLinejoin="round"
        strokeOpacity="0.65"
      >
        <path
          d="M12 12.6c-3.4.2-7.1-1.3-9.3-3.9 3.4-.4 7.1 1.1 9.3 3.9Z"
          className="fill-blossom"
          fillOpacity="0.5"
        />
        <path
          d="M12 12.6c3.4.2 7.1-1.3 9.3-3.9-3.4-.4-7.1 1.1-9.3 3.9Z"
          className="fill-blossom"
          fillOpacity="0.5"
        />
        <path
          d="M12 12.5c-2.6-1.3-4.8-4-5.4-7.4 2.6 1.2 4.6 4.1 5.4 7.4Z"
          className="fill-blossom"
          fillOpacity="0.75"
        />
        <path
          d="M12 12.5c2.6-1.3 4.8-4 5.4-7.4-2.6 1.2-4.6 4.1-5.4 7.4Z"
          className="fill-blossom"
          fillOpacity="0.75"
        />
        <path
          d="M12 2.2c1.6 3.2 1.6 7.2 0 10.3-1.6-3.1-1.6-7.1 0-10.3Z"
          className="fill-blossom"
          fillOpacity="0.32"
        />
      </g>
      <circle cx="12" cy="12.6" r="1.15" className="fill-blossom-heart" />
    </svg>
  );
}

/* --------------------------------------------------------------- section rule

   What separates one band of the page from the next, in place of a plain 1px
   border: a lotus between two leaves, with hairlines that fade out towards the
   page edges rather than running to them, so the cluster reads as the centre
   of a drawn rule instead of a bead stuck on a line.

   Used only where the background is the same on both sides of it. Where the
   colour changes — into the yatra band, into the footer — the change itself is
   the division and a rule on top of it would be one line too many. */
export function SectionRule({ className }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-6xl items-center gap-3 px-4 sm:px-6",
        className
      )}
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-border" />
      <span className="flex shrink-0 items-center gap-1.5">
        <Leaf className="size-2.5 -scale-x-100 -rotate-12" />
        <Lotus className="size-5" />
        <Leaf className="size-2.5 -rotate-12" />
      </span>
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-border" />
    </div>
  );
}

/* ------------------------------------------------------------- floral sprig

   A wider cluster for the top of a section that has no rule above it — two
   leaves, two blossoms and a lotus, arranged symmetrically the way the poster
   sets flowers along the foot of its stage. */
export function FloralSprig({ className }) {
  return (
    <span
      className={cn("inline-flex items-end justify-center gap-1", className)}
      aria-hidden="true"
    >
      <Leaf className="size-3 -scale-x-100 -rotate-[18deg]" />
      <Blossom className="size-2.5" tone="cream" />
      <Lotus className="size-7" />
      <Blossom className="size-2.5" />
      <Leaf className="size-3 -rotate-[18deg]" />
    </span>
  );
}

/* -------------------------------------------------------------- scallop lip

   The lobed edge along the poster's curtain tops and the plinth the figures
   stand on. Stays gold rather than joining the botanicals: this one is
   architecture, not planting.

   Drawn as an SVG `<pattern>` rather than stretched across a `viewBox`, so a
   lobe is 18px wide on a phone and on a 4K monitor — stretch it to the
   viewport and the scallops turn into shallow waves on a wide screen and the
   motif stops reading. `patternId` because a page can hold more than one of
   these and duplicate SVG ids resolve to whichever came first. */
export function ScallopEdge({ className, patternId = "iyf-scallop" }) {
  return (
    <svg
      className={cn("block h-2 w-full text-primary/20", className)}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={patternId}
          width="18"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 0H18Q9 11 0 0Z" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

/* --------------------------------------------------------------- vine spray

   The flowering branch that hangs into the poster's top corners: three stems,
   fifteen leaves and six blossoms, all hand-placed. The irregularity is the
   whole point — leaves at even spacing and a constant angle read as a border
   pattern, not as a plant — so no two angles repeat and the scales wander
   between 0.65 and 1.05.

   Drawn for the top-left corner. `flip` mirrors it for the top-right, which is
   how the poster does it too. */
const LEAVES = [
  [26, 15, -22, 1], [44, 26, 18, 0.9], [58, 44, -14, 1.05],
  [72, 66, 26, 0.85], [84, 92, -8, 0.95], [95, 120, 20, 0.8],
  [18, 34, 34, 0.8], [34, 58, -30, 0.9], [46, 84, 22, 0.75],
  [12, 18, -48, 0.7], [38, 11, 41, 0.72], [66, 31, -37, 0.78],
  [89, 75, 44, 0.7], [57, 110, -25, 0.72], [104, 139, 15, 0.68],
];

const BLOSSOMS = [
  [53, 19, 1, "rose"], [79, 53, 0.85, "cream"], [66, 104, 0.9, "rose"],
  [21, 45, 0.7, "cream"], [93, 111, 0.75, "rose"], [40, 73, 0.62, "rose"],
];

export function VineSpray({ className, flip = false }) {
  return (
    <svg
      viewBox="0 0 150 150"
      fill="none"
      className={cn("size-40", flip && "-scale-x-100", className)}
      aria-hidden="true"
    >
      <g
        className="stroke-leaf-deep"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.8"
        fill="none"
      >
        <path d="M2 4c34 8 60 30 82 64 14 22 24 48 30 76" />
        <path d="M24 9c14 19 20 41 22 65" />
        <path d="M8 28c20 14 34 36 42 62" />
      </g>

      {LEAVES.map(([x, y, angle, scale]) => (
        <g
          key={`${x}-${y}`}
          transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
        >
          <path
            d="M0 0c4.2-5 12.6-5 16.8 0-4.2 5-12.6 5-16.8 0Z"
            className="fill-leaf stroke-leaf-deep"
            fillOpacity="0.8"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M1.2 0h14.4"
            className="stroke-leaf-deep"
            strokeWidth="0.8"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
      ))}

      {BLOSSOMS.map(([x, y, scale, tone]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${scale})`}>
          <BlossomPetals tone={tone} />
        </g>
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------- eyebrow mark

   The small lotus that sits before a section's eyebrow line. The eyebrow is
   already the quietest piece of type on a page; this gives it a mark without
   making it louder, and repeating it across the site is what ties the inner
   pages back to the home page. */
export function Eyebrow({ children, className }) {
  return (
    <p
      className={cn(
        "flex items-center gap-2 text-xs font-semibold tracking-wider text-primary uppercase",
        className
      )}
    >
      <Lotus className="size-4 shrink-0" />
      {children}
    </p>
  );
}


/* --------------------------------------------------------------- cusped arch

   The mehrab the poster frames its whole scene inside, and the one piece of
   this set that is a statement rather than a whisper.
   `clipPathUnits="objectBoundingBox"` means the path is written in fractions
   of whatever it is clipping, so a single definition fits the hero photograph
   at every breakpoint with no measuring and no resize listener.

   Seven lobes, springing at 24% of the picture's height and touching the top
   edge dead centre. An earlier version took a 4.5% bite, on the reasoning
   that a deeper one would behead somebody standing at the edge of a group
   photograph. That stays true at the *corners* — which is exactly why the cut
   is deep at the sides and nothing at all in the middle, where the deity and
   the people who matter in the frame actually stand.

   Drawn as a line and nothing else: one hairline round the whole opening, no
   carving, no masonry, no shading. The photograph is the subject and the
   frame is a rule around it. */
export const ARCH_CLIP_ID = "iyf-cusped-arch";

/* The curve, left springing to right springing.

   Cusps and lobe peaks are both sampled off the same half-ellipse — centre
   (.5, .24), radii (.5, .24) — the peaks on the ellipse itself and the cusps
   on one shrunk by 14%. Sampling by angle rather than by x is what makes the
   lobes near the sides narrow and upright and the one over the centre broad,
   the way a real multifoil opens out as it climbs.

   The two end lobes are the exception: their control points are pinned to
   x = 0 and x = 1 instead of following the ellipse outwards, because out
   there the ellipse's normal points sideways and a lobe drawn "outward" would
   bulge past the opening and be shaved flat by the clip. Pinned, the arch
   leaves the springing vertically — which is what masonry does anyway. */
const ARCH_CURVE = [
  "M0 .24",
  "Q0 .178 .113 .15",
  "Q.046 .066 .232 .079",
  "Q.248-.011 .404 .039",
  "Q.5-.039 .596 .039",
  "Q.752-.011 .768 .079",
  "Q.954 .066 .887 .15",
  "Q1 .178 1 .24",
].join(" ");

/* The opening: the arch, then straight down the jambs to a pair of softened
   bottom corners. 0.045 across against 0.036 down is the same visual radius
   once the 4:5 box stretches the units. */
const ARCH_D = `${ARCH_CURVE} L1 .964 Q1 1 .955 1 L.045 1 Q0 1 0 .964 Z`;

/* The echo: the same arch again, a little outside the first.

   Concentric rather than offset — same centre (.5, .24), radii grown from
   (.5, .24) to (.54, .29) — because a curve nudged bodily upwards runs into
   its own springing and crosses the line it is supposed to parallel. Grown
   about the centre, the two stay a constant distance apart all the way round.

   It is drawn outside the picture on three sides, which is the whole point of
   it: a rule that leaves the frame is a drawing, and a rule that stops at the
   frame is a border. The box it lives in is sized for that overhang, and the
   two short tails at the springing stop the line ending in mid-air. */
const ARCH_ECHO_D = [
  "M-.04 .33",
  "L-.04 .24",
  "Q-.04 .165 .082 .132",
  "Q.01 .03 .21 .045",
  "Q.228-.063 .397-.003",
  "Q.5-.097 .603-.003",
  "Q.772-.063 .79 .045",
  "Q.99 .03 .918 .132",
  "Q1.04 .165 1.04 .24",
  "L1.04 .33",
].join(" ");

/** The clip path's definition. Render once, anywhere in the tree. */
export function ArchClipDef() {
  return (
    <svg className="absolute size-0" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={ARCH_CLIP_ID} clipPathUnits="objectBoundingBox">
          <path d={ARCH_D} />
        </clipPath>
      </defs>
    </svg>
  );
}

/**
 * The frame: a hairline round the opening, and a second, lighter one tracing
 * it from just outside.
 *
 * Nothing is filled. The corners the arch cuts away are left open, so what
 * shows through them is the page and the hero's own glow rather than a patch
 * of flat colour pretending to be masonry.
 *
 * The box is deliberately bigger than the picture — 110% wide, 106% tall, and
 * pulled back up and left by the difference — because the echo runs outside
 * the photograph on three sides and an `<svg>` clips to its own viewport. The
 * viewBox's origin and size match those percentages exactly, so one unit is
 * still one picture-width across and one picture-height down and the two
 * arches cannot drift apart.
 *
 * `preserveAspectRatio="none"` stretches the path to the box the same way the
 * clip path does; `vector-effect` is what stops that stretch from squashing
 * the stroke to a thread at the top and a rope down the sides.
 */
export function ArchFrame({ className }) {
  return (
    <svg
      viewBox="-0.05 -0.06 1.10 1.06"
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none absolute -top-[6%] -left-[5%] h-[106%] w-[110%] text-brand-gold-deep/70 dark:text-brand-gold/60",
        className
      )}
      aria-hidden="true"
    >
      <path
        d={ARCH_ECHO_D}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="1"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={ARCH_D}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ---------------------------------------------------------------- curtains

   Two plain panels across the opening, drawn apart a moment after the page
   paints. The darshan is a curtain opening in a real temple — the pardah is
   pulled at the start of arati and that is the moment everybody waits for —
   so this is the one entrance animation on the site that is quoting
   something rather than decorating something.

   Flat pale saffron, and both halves of that are deliberate. The thing being
   quoted is the *moment* the cloth parts, not the cloth, so folds and brocade
   drawn in gradients are worse than no curtain at all; and a deep temple red
   over the photograph at this size reads as a page that has failed to load
   rather than as a page about to begin.

   Pure CSS, and server-rendered on purpose. A JavaScript curtain would have
   to render *open* on the server and slam shut on hydration, which is a flash
   of the photograph followed by it being taken away: the opposite of the
   effect. Rendered closed in the HTML and opened by a keyframe with `both`,
   the first frame the browser paints is already the closed curtain, and it
   opens whether or not any script ever runs.

   Under `prefers-reduced-motion` the whole layer is removed rather than
   snapped open — the alternative is a flat saffron rectangle sitting over the
   deity forever if anything stops the animation from running. */
export function Curtains() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      {/* Both panels are spelled out rather than built from a `side` prop.
          Tailwind reads the source as text, so `${side}-0` is a class that
          never gets generated. */}
      <div className="curtain curtain-left absolute inset-y-0 left-0" />
      <div className="curtain curtain-right absolute inset-y-0 right-0" />
    </div>
  );
}
