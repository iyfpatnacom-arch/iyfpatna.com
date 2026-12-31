import {
  BookOpen,
  CalendarDays,
  Camera,
  ChefHat,
  Clapperboard,
  CodeXml,
  Drama,
  Film,
  Flower2,
  HandCoins,
  HandHeart,
  Headset,
  Megaphone,
  Mic,
  Palette,
  PenTool,
  PersonStanding,
  Presentation,
  RadioTower,
  Share2,
  Smartphone,
  Video,
} from "lucide-react";

/**
 * A face for each of the twenty-two sevas.
 *
 * The printed poster is a grid of coloured tiles, and somebody arrives at this
 * page having just looked at it — so the picker is a grid of coloured tiles
 * too. A wall of twenty-two identical text pills would be a different thing
 * from the sheet in their hand, and slower to read besides: at this count the
 * icon is what the eye lands on and the words only confirm it.
 *
 * Colour is by family, not per tile. The poster can afford twenty-two hues
 * because it is a poster; a form cannot, and six families keep the grid
 * scannable — the camera work is one colour, the stage arts another — while
 * still looking like the sheet it came from.
 */
const FAMILY = {
  /** Anything pointed at a lens. */
  lens: "bg-rose-500/12 text-rose-600 dark:bg-rose-400/12 dark:text-rose-300",
  /** Made on a screen: design, decks, marketing, code. */
  screen:
    "bg-violet-500/12 text-violet-600 dark:bg-violet-400/12 dark:text-violet-300",
  /** Performed in front of people. */
  stage: "bg-amber-500/15 text-amber-700 dark:bg-amber-400/12 dark:text-amber-300",
  /** The temple's own work — books, kitchen, flowers, festivals. */
  temple:
    "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300",
  /** Holding everything else up from behind. */
  support: "bg-sky-500/12 text-sky-700 dark:bg-sky-400/12 dark:text-sky-300",
  /** "Whatever is needed" — the house colour, because it is the house answer. */
  any: "bg-brand-gold/20 text-brand-gold-deep dark:bg-brand-gold/15 dark:text-brand-gold-light",
};

/** Keyed by the slugs in lib/seva/fields.js, in the poster's order. */
export const SEVA_META = {
  video_editing: { Icon: Clapperboard, family: "lens" },
  reel_making: { Icon: Smartphone, family: "lens" },
  photography: { Icon: Camera, family: "lens" },
  videography: { Icon: Video, family: "lens" },
  cinematography: { Icon: Film, family: "lens" },
  graphic_design: { Icon: PenTool, family: "screen" },
  ppt: { Icon: Presentation, family: "screen" },
  social_media: { Icon: Share2, family: "screen" },
  digital_marketing: { Icon: Megaphone, family: "screen" },
  singing: { Icon: Mic, family: "stage" },
  acting_drama: { Icon: Drama, family: "stage" },
  spiritual_dance: { Icon: PersonStanding, family: "stage" },
  book_distribution: { Icon: BookOpen, family: "temple" },
  cooking: { Icon: ChefHat, family: "temple" },
  flower_decoration: { Icon: Flower2, family: "temple" },
  event_management: { Icon: CalendarDays, family: "temple" },
  live_streaming: { Icon: RadioTower, family: "support" },
  data_entry: { Icon: Headset, family: "support" },
  fundraising: { Icon: HandCoins, family: "support" },
  art_craft: { Icon: Palette, family: "stage" },
  web_app: { Icon: CodeXml, family: "screen" },
  any: { Icon: HandHeart, family: "any" },
};

/* A slug with no entry would otherwise render an empty tile, which reads as a
   broken image rather than as a seva. */
const FALLBACK = { Icon: HandHeart, family: "any" };

export function sevaMeta(id) {
  const meta = SEVA_META[id] ?? FALLBACK;
  return { Icon: meta.Icon, tone: FAMILY[meta.family] };
}
