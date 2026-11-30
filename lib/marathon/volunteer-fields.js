/**
 * The closed sets the volunteer application asks about, in one place.
 *
 * The form, the server action that re-validates it, the mongoose schema and
 * the coordinator's list all need the same four option lists. Spelling them
 * out four times is four chances for "evening" to become "evenings" in one of
 * them and for a stored row to stop matching its own enum, so they live here
 * and every one of those files imports them.
 *
 * Nothing here touches mongoose or next-intl, so the client form can import it
 * as cheaply as the model does. The values are storage keys, never labels —
 * what a volunteer reads comes out of `marathon.reg_*` in the message bundle,
 * because this form is filled in in Hindi more often than in English.
 */

/** When in the day they can go out. "other" opens a free-text box. */
export const SERVE_TIMES = ["morning", "afternoon", "evening", "other"];

/**
 * Days a week, as bands rather than a number.
 *
 * The bands overlap at four and start at three because that is what the form
 * these replaced asked, and a coordinator reading "4-5" against last year's
 * answers wants the same three buckets. Stored as the label's own digits so a
 * row is readable without a lookup table.
 */
export const SERVE_DAYS = ["3-4", "4-5", "6-7"];

/** Message-bundle key suffix for a band, since "3-4" is not one. */
export const SERVE_DAY_KEYS = { "3-4": "34", "4-5": "45", "6-7": "67" };

export const AGE_MIN = 12;
export const AGE_MAX = 99;

/**
 * The bounds on a distribution target.
 *
 * One is the floor because aiming at zero books is not an application. The
 * ceiling is loose on purpose: the biggest distributors in a marathon do run
 * into four figures, and a coordinator would rather read an ambitious number
 * than have the form argue with somebody about it.
 */
export const TARGET_MIN = 1;
export const TARGET_MAX = 10000;
