/**
 * The seva intake's choice fields, in one place.
 *
 * Shared by the form, the route and the model so the three cannot drift: a
 * chip the form offers that the route rejects is a volunteer who fills the
 * page in and gets "invalid" back, and that is the one failure nobody reports.
 */

/**
 * What somebody can offer — the twenty-two tiles on the Talent Hunt poster,
 * in the poster's own order so a volunteer holding the printed sheet finds
 * the chip where their eye already is.
 *
 * Multi-select: most people tick two or three. `any` stays last and is the
 * commonest single answer.
 */
export const SEVA_AREAS = [
  "video_editing",
  "reel_making",
  "photography",
  "videography",
  "cinematography",
  "graphic_design",
  "ppt",
  "social_media",
  "digital_marketing",
  "singing",
  "acting_drama",
  "spiritual_dance",
  "book_distribution",
  "cooking",
  "flower_decoration",
  "event_management",
  "live_streaming",
  "data_entry",
  "fundraising",
  "art_craft",
  "web_app",
  "any",
];

/** When they are free. Single choice; a roster needs one answer, not a range. */
export const SEVA_AVAILABILITY = ["weekends", "weekday_eve", "weekday_day", "anytime"];

export const SEVA_GENDERS = ["male", "female", "other"];

export const AGE_MIN = 12;
export const AGE_MAX = 90;

/* How much, per week. A coordinator building a roster needs a quantity, not
   only a window — "weekends" from someone with two hours and from someone
   with sixteen are different people. Both are capped at something a human
   could actually mean, so a fat-fingered 500 is rejected at the boundary
   rather than stored. */
export const HOURS_MIN = 1;
export const HOURS_MAX = 80;
export const DAYS_MIN = 1;
export const DAYS_MAX = 7;
