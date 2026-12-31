/**
 * Identity, governance and link map for iyfpatna.in — in one place.
 *
 * IYF Patna is not an independent society: it is the youth wing of ISKCON
 * Patna, and every public surface has to say so. The header, the footer, the
 * about page and the page metadata all read their wording from here rather
 * than each restating the relationship in their own words, so the claim can
 * never drift between pages.
 *
 * Anything that differs between environments (the yatra host, contact
 * details) is read from the environment with a production default, so a
 * developer running locally still sees the real values in the footer they are
 * proofreading.
 */

/** Strips scheme and trailing slash: "https://a.b/" -> "a.b". */
function hostOf(url, fallback) {
  const host = String(url || "")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "")
    .trim();
  return host || fallback;
}

export const ORG = {
  /** The youth wing itself. */
  name: "ISKCON Youth Forum Patna",
  shortName: "IYF Patna",

  /**
   * The parent body. IYF Patna has no separate legal personality — donations,
   * registrations and every legal notice run through ISKCON Patna, so this is
   * the name that belongs on the legal pages.
   */
  parent: "ISKCON Patna",
  parentLegalName:
    process.env.NEXT_PUBLIC_ORG_LEGAL_NAME ||
    "International Society for Krishna Consciousness (ISKCON), Patna",

  address:
    process.env.NEXT_PUBLIC_ORG_ADDRESS ||
    "Sri Sri Radha Banke Bihari Temple, Buddha Marg, Patna - 800001, Bihar, India",

  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "official.iyfpatna@gmail.com",
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || "+91 90310 54013",

  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://iyfpatna.in",
  domain:
    process.env.NEXT_PUBLIC_ORG_DOMAIN ||
    hostOf(process.env.NEXT_PUBLIC_SITE_URL, "iyfpatna.in"),

  /** Date the legal pages were last reviewed. Bump when you edit them. */
  policyUpdated: process.env.NEXT_PUBLIC_POLICY_UPDATED || "2026-09-29",
};

/**
 * The Vrindavan yatra runs as its own deployment with its own payment
 * gateway and database, so the nav points at it by absolute URL rather than
 * importing any of it.
 *
 * Kept as one env-overridable constant on purpose: if the yatra is later
 * folded in as a route or proxied through a multi-zone rewrite, this single
 * value becomes "/yatra" and every link follows.
 */
export const YATRA_URL =
  process.env.NEXT_PUBLIC_YATRA_URL || "https://yatra.iyfpatna.in";

/**
 * Departure day of the Vrindavan yatra, as an IST calendar date. The promo
 * modal counts down to it; the printed date itself lives in the messages.
 */
export const YATRA_DEPARTURE = "2026-10-24";

/** True when the yatra lives on another host and the link must leave the site. */
export const yatraIsExternal = /^https?:\/\//i.test(YATRA_URL);

/**
 * Whether the yatra is announced on this site at all.
 *
 * On by default now that yatra bookings take live payments. Set
 * NEXT_PUBLIC_YATRA_ENABLED=false (or 0/no/off) to pull the nav item, the
 * home-page callout, the ticker, the darshan pill and the promo modal together
 * — nothing else needs editing.
 *
 * Read as a whole literal rather than `process.env[name]` because Next inlines
 * NEXT_PUBLIC_* at build time only when the reference is written out in full;
 * flipping it therefore takes a rebuild, not just a restart.
 */
export const YATRA_ENABLED = !["0", "false", "no", "off"].includes(
  String(process.env.NEXT_PUBLIC_YATRA_ENABLED || "").trim().toLowerCase(),
);

/**
 * WhatsApp group invite, surfaced by the floating button.
 *
 * Kept here rather than inline in the component because an invite link is the
 * kind of thing that gets rotated when a group is reset — one edit here moves
 * every place that offers it.
 */
export const WHATSAPP_GROUP_URL =
  process.env.NEXT_PUBLIC_WHATSAPP_GROUP_URL ||
  "https://chat.whatsapp.com/DSKWMXaVV2t0Ccm5mCwZZO?s=sh&p=a&mlu=4&ilr=4";

/**
 * The temple's general WhatsApp group — for everyone who comes to the temple,
 * not only the youth forum. Offered on the schedule page, and reached from
 * the printed QR code at /schedule#temple-whatsapp.
 *
 * Editable at /admin/settings like the youth group; this is the fallback when
 * nothing is saved there.
 */
export const TEMPLE_WHATSAPP_GROUP_URL =
  process.env.NEXT_PUBLIC_TEMPLE_WHATSAPP_GROUP_URL ||
  "https://chat.whatsapp.com/IR6FItitYPyJhN2oiYks7X?mlu=0&s=qt&p=a";

/**
 * The course batch's WhatsApp group — where someone who paid for Discover
 * Yourself actually meets the batch. Offered on the course landing page at
 * /courses/discover-yourself#whatsapp and in the confirmation after payment.
 *
 * A separate link from the two above because this one is rotated every batch,
 * not every group reset. Editable at /admin/settings; this is the fallback
 * when nothing is saved there.
 */
export const COURSE_WHATSAPP_GROUP_URL =
  process.env.NEXT_PUBLIC_COURSE_WHATSAPP_GROUP_URL ||
  "https://chat.whatsapp.com/L7HnLgpgUJ371pGSdqoxEO?s=cl&p=a&iam=2";

/**
 * The photograph beside the WhatsApp invite on the home page.
 *
 * A group photo rather than a QR code, because what the section is really
 * asking is "do you want to be in this room" — and forty faces answer that
 * better than a scannable square does.
 *
 * Intrinsic dimensions travel with it, as they do for the gallery, so
 * next/image can reserve the right box and the section does not jump as the
 * photo loads.
 */
export const WHATSAPP_GROUP_IMAGE = {
  src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.29.jpeg",
  width: 4160,
  height: 2340,
};

/**
 * Temple Management Council, as published in the footer.
 *
 * Names are proper nouns and stay in Latin script in both locales; only the
 * role is translated, via `footer.roles.<roleKey>`.
 */
export const MANAGEMENT_COUNCIL = [
  { name: "HG Raman Manohar Das", roleKey: "co_chairman" },
  { name: "HG Adi Karta Das", roleKey: "co_chairman" },
  { name: "Rachit Goel (Radhapati Charan Das)", roleKey: "tmc_member" },
  { name: "Vinod Singh (Venu Vinod Das)", roleKey: "tmc_member" },
];

/**
 * Primary navigation.
 *
 * `key` indexes into the `nav` message namespace; nothing here carries copy.
 * `external` links leave the site and are rendered with a plain anchor plus
 * rel="noopener", not the locale-aware <Link>.
 *
 * The yatra entry is present only while `YATRA_ENABLED` is set, so the header,
 * the mobile drawer and the footer all drop it together — they each map over
 * this one list rather than deciding for themselves.
 */
export const MAIN_NAV = [
  { key: "home", href: "/" },
  { key: "about", href: "/about" },
  { key: "programs", href: "/programs" },
  { key: "courses", href: "/courses" },
  { key: "festivals", href: "/festivals" },
  { key: "schedule", href: "/schedule" },
  { key: "campus", href: "/campus" },
  { key: "gallery", href: "/gallery" },
  ...(YATRA_ENABLED
    ? [{ key: "yatra", href: YATRA_URL, external: yatraIsExternal }]
    : []),
];

/**
 * Documents that must be reachable from every page.
 *
 * The payment gateway's review checks for each of privacy, terms, refund,
 * shipping and contact by name, so none of them can be dropped while the site
 * takes course fees.
 */
export const LEGAL_NAV = [
  { key: "privacy", href: "/privacy" },
  { key: "terms", href: "/terms" },
  { key: "refund", href: "/refund" },
  { key: "shipping", href: "/shipping" },
  { key: "contact", href: "/contact" },
  { key: "legal", href: "/legal" },
];

/**
 * Parent-organisation lockup shown in the top band of the header.
 *
 * These are ISKCON Patna's words, not IYF Patna's — the band exists to say
 * whose roof this site sits under before the visitor reads anything else.
 */
/** ISKCON Patna's own website, linked from the parent band in the header. */
export const PARENT_SITE_URL =
  process.env.NEXT_PUBLIC_PARENT_SITE_URL || "https://www.iskconpatna.in/";

export const PARENT_BAND = {
  society: "International Society for Krishna Consciousness",
  temple: "Sri Sri Radha Banke Bihari Temple , Patna",
  founderTitle: "Founder-Ācārya His Divine Grace",
  founderName: "A. C. Bhaktivedanta Swami Prabhupāda",
};

/**
 * Social profiles for IYF Patna.
 *
 * Deliberately empty: inventing a handle would point real visitors at an
 * account we do not control. Paste the profile URLs in here (or set the
 * matching NEXT_PUBLIC_SOCIAL_* variables) and each icon appears on its own —
 * an entry with no URL is skipped, so the row is never a set of dead links.
 */
export const SOCIAL_LINKS = [
  { key: "facebook", label: "Facebook", url: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "" },
  { key: "x", label: "X", url: process.env.NEXT_PUBLIC_SOCIAL_X || "" },
  { key: "instagram", label: "Instagram", url: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "" },
  { key: "youtube", label: "YouTube", url: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE || "" },
  { key: "whatsapp", label: "WhatsApp", url: process.env.NEXT_PUBLIC_SOCIAL_WHATSAPP || "" },
];

/** Only the profiles that have actually been configured. */
export const activeSocialLinks = SOCIAL_LINKS.filter((link) => link.url);

/**
 * The temple's daily darshan and aarti schedule.
 *
 * Times are stored as 24-hour "HH:MM" strings and formatted per locale at
 * render time, so the Hindi page shows Devanagari numerals and "पूर्वाह्न"
 * rather than a hardcoded "4:30 AM" typed twice.
 *
 * `gap` marks the closure between the midday offering and the evening
 * reopening — the schedule renders it as a break in the timeline instead of
 * letting the reader assume the temple is open straight through.
 */
export const DAILY_SCHEDULE = [
  { key: "mangala_aarti", time: "04:30", icon: "bell" },
  { key: "darshan_opens", time: "07:00", icon: "door" },
  { key: "bhoga_offering", time: "12:00", icon: "sun", gap: true },
  { key: "evening_darshan", time: "16:00", icon: "lamp" },
  { key: "sandhya_aarti", time: "18:30", icon: "flame" },
  { key: "darshan_closes", time: "20:00", icon: "moon" },
];

/**
 * Photographs supplied by IYF Patna, used by the gallery and the home hero.
 *
 * Intrinsic dimensions travel with each entry so next/image can reserve the
 * right box and the page does not jump as they load. They are remote URLs on
 * purpose — the temple's media lives on ImageKit, so adding a photo is an
 * upload plus a line here rather than a redeploy with a new binary in git.
 */
export const GALLERY_IMAGES = [
  {
    id: "stupa",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-08-30%20at%2016.03.37.jpeg",
    width: 560,
    height: 762,
  },
  {
    id: "ruins",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-08-30%20at%2016.03.51.jpeg",
    width: 878,
    height: 758,
  },
  {
    id: "steps",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-08-30%20at%2016.03.02.jpeg",
    width: 1600,
    height: 784,
  },
  {
    id: "temple",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-08-30%20at%2016.03.25.jpeg",
    width: 571,
    height: 762,
  },
  //add these images https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.29.jpeg
//https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.31.jpeg
//https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.37.jpeg
 {
    id: "temple",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.29.jpeg",
    width: 571,
    height: 762,
  },
  {
    id: "temple",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.31.jpeg",
    width: 571,
    height: 762,
  },
  {
    id: "temple",
    src: "https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-02%20at%2013.03.37.jpeg",
    width: 571,
    height: 762,
  },

];

/** The photograph beside the home page headline. */
export const HERO_IMAGE = 'https://ik.imagekit.io/mnkh9j9dw/IYF/WhatsApp%20Image%202026-09-21%20at%2008.50.53.jpeg';

/**
 * Fallback artwork for Programs and Courses.
 *
 * Every card falls back to its category's clip, so the pages look complete
 * today. An individual Program or Course overrides it simply by having a
 * `video` (or `image`) of its own in the database — see `mediaFor` below,
 * which is the single place that decides. Adding per-item clips later needs
 * no code change at all.
 */
export const DEFAULT_MEDIA = {
  program:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260826_124724_bc041163-d651-425f-aea3-2acc1efc2c96.mp4",
  course:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260405_170732_8a9ccda6-5cff-4628-b164-059c500a2b41.mp4",
};

/**
 * Resolves what to show at the top of a Program or Course card.
 *
 * Precedence: the item's own video, then its own still image, then the
 * category default. Returns `{ kind, src }` so the renderer never has to
 * sniff the file extension.
 */
export function mediaFor(item, itemType) {
  if (item?.video) return { kind: "video", src: item.video };
  if (item?.image) return { kind: "image", src: item.image };
  const fallback = DEFAULT_MEDIA[itemType];
  return fallback ? { kind: "video", src: fallback } : null;
}

/**
 * Programs and courses shown when the database is unreachable, so these pages
 * are never blank. Same shape as the documents they stand in for; real rows
 * replace them entirely as soon as Mongo answers.
 */
export const FALLBACK_PROGRAMS = [
  {
    _id: "fallback-mantra-meditation",
    title: { hi: "मंत्र ध्यान", en: "Mantra Meditation" },
    description: {
      hi: "हर रविवार, हम मंत्र ध्यान सत्र के लिए एकत्र होते हैं।",
      en: "Our weekly mantra meditation session.",
    },
    schedule: { hi: "हर रविवार, शाम 5:30 बजे", en: "Every Sunday, 5:30 PM" },
    location: { hi: "इस्कॉन मंदिर, पटना", en: "ISKCON Temple, Patna" },
  },
  {
    _id: "fallback-weekly-seminar",
    title: { hi: "साप्ताहिक संगोष्ठी", en: "Weekly Seminar" },
    description: {
      hi: "हर सप्ताह गीता जैसे आध्यात्मिक विषयों पर एक संगोष्ठी।",
      en: "A weekly seminar on spiritual topics such as the Gita in daily life.",
    },
    schedule: { hi: "हर बुधवार, शाम 6:00 बजे", en: "Every Wednesday, 6:00 PM" },
    location: { hi: "इस्कॉन मंदिर, पटना", en: "ISKCON Temple, Patna" },
  },
];

export const FALLBACK_COURSES = [
  {
    _id: "fallback-gita-mastery",
    title: { hi: "गीता में प्रवीणता", en: "Bhagavad Gita Mastery" },
    description: {
      hi: "गीता की मूल शिक्षाओं की एक श्रृंखला — आत्मा, कर्म और जीवन का उद्देश्य।",
      en: "A series covering the Gita's core teachings — the soul, karma and the purpose of life.",
    },
    duration: { hi: "6 सप्ताह", en: "6 weeks" },
    level: "beginner",
  },
  {
    _id: "fallback-discover-yourself",
    slug: "discover-yourself",
    title: { hi: "खुद को खोजें", en: "Discover Yourself" },
    description: {
      hi: "फोकस, स्पष्टता और आंतरिक स्थिरता पर 2 दिन की मास्टरक्लास — व्यावहारिक ध्यान और प्राचीन ज्ञान।",
      en: "A 2-day masterclass on focus, clarity and inner stability — practical meditation and ancient wisdom.",
    },
    duration: { hi: "2 दिन · 6 सत्र", en: "2 days · 6 sessions" },
    level: "beginner",
  },
  {
    _id: "fallback-journey-of-self-discovery",
    title: { hi: "आत्म-खोज की यात्रा", en: "Journey of Self Discovery" },
    description: {
      hi: "अपने भीतर की यात्रा — ध्यान, आत्म-चिंतन और गीता के ज्ञान के माध्यम से स्वयं को जानने का एक पाठ्यक्रम।",
      en: "A course on knowing yourself — meditation, self-reflection and the Gita's wisdom, taken step by step.",
    },
    duration: { hi: "4 सप्ताह", en: "4 weeks" },
    level: "beginner",
  },
  {
    _id: "fallback-yoga-modern-age",
    title: { hi: "आधुनिक युग के लिए योग", en: "Yoga for the Modern Age" },
    description: {
      hi: "आधुनिक जीवन में योग के सिद्धांतों और अभ्यासों पर एक व्यावहारिक कोर्स।",
      en: "A practical course on the principles and practices of yoga in modern life.",
    },
    duration: { hi: "3 सप्ताह", en: "3 weeks" },
    level: "beginner",
  },
];

/* --------------------------------------------------------------- donations */

/**
 * Where a donation is actually taken.
 *
 * On this site, since the youth forum got its own Razorpay integration. The
 * money is still ISKCON Patna's — IYF Patna has no separate legal personality
 * and every offering is collected on the temple's behalf, which is why the
 * receipt says so in those words and carries the trust's 80G registration
 * rather than a number of its own.
 *
 * What changed is only where the card is typed: /donate is a checkout now
 * instead of a landing page that handed the visitor to iskconpatna.in. The
 * promise the privacy policy makes is unaffected and still true — the card,
 * UPI ID and bank details are entered on Razorpay's own checkout and never
 * reach this server (see `lib/payments/razorpay.js`).
 */

/** The policies that govern a donation: ours, because the payment is ours. */
export const DONATION_POLICIES = [
  { key: "terms", href: "/terms" },
  { key: "refund", href: "/refund" },
  { key: "privacy", href: "/privacy" },
];

/**
 * The sevas ISKCON Patna publishes, in the order the temple lists them.
 *
 * Only numbers and keys live here. Every word — the seva's name, what it pays
 * for, the sentence describing its impact — is copy and comes from the
 * `donate.seva.<key>` message namespace, so Hindi is a translation rather
 * than a second hardcoded list that can drift.
 *
 * `unit` is the rupee cost of one unit of whatever the seva buys: one meal,
 * one day of worship, one Gita. The card divides the chosen amount by it to
 * say what that amount actually does, which is how the temple's own page
 * presents each seva. Change an amount here and the impact line follows.
 *
 * `image` is optional and only set where the temple has supplied a photograph
 * of the seva itself from its own ImageKit library. A card without one falls
 * back to its icon, so a seva never waits on a photo to be listed — and the
 * photo is never a stand-in picture of something the temple does not do.
 */
export const SEVA_LIST = [
  {
    key: "janmashtami",
    slug: "janmashtami",
    icon: "festival",
    tagged: true,
    unit: 40,
    amounts: [1100, 2100, 5100, 11000],
    defaultAmount: 2100,
    /* The one dated entry. Rendered only while it is still ahead of us — see
       the `upcoming` check on the donate page — so the card degrades to an
       ordinary festival seva the day after rather than advertising a date
       that has passed. */
    date: "2026-09-04",
  },
  {
    key: "anna_daan",
    slug: "anna-daan",
    icon: "meal",
    tagged: true,
    unit: 40,
    amounts: [501, 1100, 2100, 5100],
    defaultAmount: 1100,
    image: "https://ik.imagekit.io/mnkh9j9dw/IYF/food.jpg",
  },
  {
    key: "vastra_daan",
    slug: "vastra-daan",
    icon: "cloth",
    unit: 500,
    amounts: [501, 1100, 2100, 5100],
    defaultAmount: 1100,
    image:
      "https://ik.imagekit.io/mnkh9j9dw/IYF/147c253a-09bd-4a76-bffe-1a73bf37c5bc.jpg",
  },
  {
    key: "deity_seva",
    slug: "deity-seva",
    icon: "flower",
    unit: 2100,
    amounts: [1100, 2100, 5100, 11000],
    defaultAmount: 2100,
  },
  {
    key: "gau_seva",
    slug: "gau-seva",
    icon: "cow",
    unit: 150,
    amounts: [501, 1100, 2100, 5100],
    defaultAmount: 1100,
  },
  {
    key: "gita_daan",
    slug: "gita-daan",
    icon: "book",
    unit: 250,
    amounts: [501, 1100, 2500, 5100],
    defaultAmount: 1100,
  },
  {
    /* The marathon's own seva — see `GITA_MARATHON` below for why it is a
       separate entry and not gita-daan with a different landing page. */
    key: "gita_marathon",
    slug: "gita-marathon",
    icon: "book",
    tagged: true,
    unit: 250,
    /* The six sponsorships the temple publishes, as `GITA_MARATHON_TIERS`
       spells them out. `suggestedAmounts` reads them from there rather than
       from here, so the chips in the donation dialog and the cards on the
       marathon page can never offer different numbers; these four are what a
       narrower surface (the seva card on /donate) shows. */
    amounts: [2750, 7500, 12750, 27000],
    defaultAmount: 7500,
    /* Listed on /donate only while the marathon runs. Outside the window the
       dedicated page still works and still takes a donation — somebody
       sponsoring in December is finishing something they started. */
    season: { start: "2026-11-01", end: "2026-12-07" },
  },
  {
    key: "nitya_seva",
    slug: "nitya-seva",
    icon: "recurring",
    tagged: true,
    unit: 1100,
    amounts: [501, 1100, 2100, 5100],
    defaultAmount: 1100,
    /* The one seva whose card sends the visitor somewhere instead of opening
       the donation dialog. A standing order is set up, not paid: it needs a
       bank mandate, a cancellation promise and a price list in rupees a day,
       none of which fits in a card — and a card headed "Monthly" that quietly
       took a single payment would be the site mis-selling its own seva.

       `amounts` above is kept for the amount a *one-time* gift towards nitya
       seva would be, which is still a thing somebody can do from the general
       donate dialog; the chips simply are not shown on this card. See
       `NITYA_SEVA_TIERS` for what the pledge page actually offers. */
    page: "/donate/nitya-seva",
  },
  {
    key: "temple_seva",
    slug: "temple-seva",
    icon: "temple",
    tagged: true,
    unit: 5100,
    amounts: [2100, 5100, 11000, 51000],
    defaultAmount: 5100,
  },
];

/**
 * The named offerings inside deity seva, at the prices the temple publishes.
 *
 * Deity seva is the one seva where the donor picks a thing rather than an
 * amount — dhoop, a payal, the phool bangla — so it cannot be an amount chip
 * like the other sevas. The list is fixed by the temple: each entry is an
 * offering with its own price, not a suggested contribution, which is why
 * there is no `unit` and no impact line here.
 *
 * Every one of them is the same seva as far as the gateway is concerned, so
 * they all deep-link to `deity-seva` with the price preset. Only the keys and
 * the numbers live here; the names are in `donate.pitru.vigraha.options.<key>`.
 */
export const VIGRAHA_SEVA_SLUG = "deity-seva";

export const VIGRAHA_SEVA_OPTIONS = [
  { key: "dhoop", amount: 201 },
  { key: "aarti", amount: 501 },
  { key: "itra", amount: 651 },
  { key: "payal", amount: 1000 },
  { key: "bansuri", amount: 2500 },
  { key: "mukut", amount: 5500 },
  { key: "singhasan", amount: 7000 },
  { key: "pushpamala", amount: 10000 },
  { key: "abhishek", amount: 11000 },
  { key: "aabhushan", amount: 21000 },
  { key: "phool_bangla", amount: 100000 },
];

/* ------------------------------------------------------- gita marathon */

/**
 * The Gita Marathon — ISKCON's November book distribution drive.
 *
 * It is two things on this site, and they are deliberately kept apart:
 *
 *   giving        /donate/gita-marathon, where somebody sponsors copies of
 *                 Bhagavad-gita for a volunteer to distribute. An ordinary
 *                 donation against an ordinary seva, settled by the ordinary
 *                 pipeline, with an 80G acknowledgement at the end of it.
 *
 *   distributing  /activity/gita-marathon, where a volunteer records the books
 *                 they have actually put into people's hands and the money
 *                 they took for them. That is a sale, not a donation: see
 *                 `lib/marathon/books.js`.
 *
 * `bookPrice` is the sponsored cost of one Gita — what a donor pays for a copy
 * somebody else will receive. It is lower than either retail price in
 * `GITA_BOOKS` on purpose: a sponsor covers printing, and the volunteer's
 * counter price covers printing and the temple's costs beyond it.
 *
 * The dates are the marathon's own, and the only thing that reads them is the
 * seva's `season` above — the dedicated page never closes on a date, because
 * a sponsorship offered on the 1st of December is still a sponsorship.
 */
export const GITA_MARATHON = {
  slug: "gita-marathon",
  sevaKey: "gita_marathon",
  bookPrice: 250,
  start: "2026-11-01",
  end: "2026-12-07",
  /** The Google Form the marathon ran on before this. Kept for the record. */
  legacyFormUrl: "https://forms.gle/ZQmyZX3WBh3LYCo18",
};

/**
 * The sponsorships, as the temple publishes them.
 *
 * Every tier is the same `bookPrice` x a number of Gitas — 11 for Ekadashi, 30
 * for a month of a copy a day, 51 and 108 and 251 and 501 because those are
 * the numbers a sankirtan devotee counts in. So nothing here is a price list
 * so much as an arithmetic the donor can check, which is why the number of
 * books rather than the amount is what each card leads with.
 *
 * Only the numbers live here. Every word — the tier's name, what it is for —
 * is in `donate.gita_marathon.tiers.<key>`.
 */
export const GITA_MARATHON_TIERS = [
  { key: "b11", books: 11, amount: 2750 },
  { key: "b30", books: 30, amount: 7500 },
  { key: "b51", books: 51, amount: 12750 },
  { key: "b108", books: 108, amount: 27000, featured: true },
  { key: "b251", books: 251, amount: 62750 },
  { key: "b501", books: 501, amount: 125250 },
];

/**
 * Nitya Seva — the monthly standing order.
 *
 * Every other seva on this site is a single offering: the donor decides once,
 * pays once, and the temple thanks them once. Nitya seva is the one that is a
 * *commitment*, and that difference is the whole reason it has a page, a price
 * list and a mandate of its own rather than a chip in the donation dialog.
 *
 * What the temple actually needs is not a bigger gift, it is a predictable
 * one. The deity is offered bhoga six times a day whether or not anybody gave
 * that morning, the lamps are lit in Kartik whether or not it was a good
 * festival for collections, and the only kind of income that matches an
 * expense like that is income that arrives on the same date every month.
 *
 * `totalMonths` is how long a mandate is authorised for, not how long anybody
 * is asked to give: Razorpay requires a finite `total_count` on a
 * subscription, ten years is the longest horizon worth putting in front of a
 * donor, and a pledge can be cancelled from its own page on any day of it.
 *
 * `daysPerMonth` is the divisor behind every "₹11 a day" on the page. Thirty
 * rather than 30.44 because the tiers are *built* from the daily figure (see
 * `NITYA_SEVA_TIERS`) — the daily number is the real one and the monthly
 * charge is exactly thirty of them, so the arithmetic the donor checks on the
 * page is the arithmetic their bank statement will show.
 */
export const NITYA_SEVA = {
  slug: "nitya-seva",
  sevaKey: "nitya_seva",
  /** DN is the one-time donation prefix; a pledge counts on its own. */
  orderPrefix: "NS",
  daysPerMonth: 30,
  totalMonths: 120,
};

/**
 * The pledges, as the temple publishes them — a daily figure first.
 *
 * A monthly amount is the thing a donor weighs against their other monthly
 * amounts, which is a contest a temple loses. A daily figure is weighed
 * against a cup of tea, which is a contest it wins — and it is the honest
 * framing besides, because the seva really is daily and the charge is only
 * batched monthly for the bank's sake.
 *
 * So the daily number is the published one and `amount` is thirty of it,
 * exactly. Eleven, twenty-one, fifty-one and a hundred and eight are the
 * numbers a devotee counts in, which is what makes this a price list a temple
 * can put its name to rather than a pricing table.
 *
 * Only the numbers live here. Every word — the tier's name, what it sustains
 * — is in `donate.nitya.tiers.<key>`, so it can be reworded without touching
 * an amount and without a deploy reaching into the arithmetic.
 */
export const NITYA_SEVA_TIERS = [
  { key: "d11", perDay: 11, amount: 330 },
  { key: "d21", perDay: 21, amount: 630 },
  { key: "d51", perDay: 51, amount: 1530, featured: true },
  { key: "d108", perDay: 108, amount: 3240 },
];

/**
 * Srila Prabhupada, who asked for the books to be distributed.
 *
 * The one portrait the site already carries (the Sarathi avatar reads the same
 * file), so the marathon page heads itself with him rather than with a stock
 * photograph of a book stall. Served off IYF Patna's own ImageKit library like
 * every other photograph here.
 */
export const GITA_MARATHON_PORTRAIT =
  "https://ik.imagekit.io/mnkh9j9dw/IYF/srila-prabhupada-protrait.jpg";

/**
 * The trust's registration numbers, as published by ISKCON Patna.
 *
 * Printed in full on the donate page for two readers: a donor who needs them
 * to claim the deduction, and a payment gateway reviewing the site, which has
 * to be able to see which registered entity the money reaches.
 */
export const DONATION_COMPLIANCE = {
  trustAct: "Maharashtra Public Trust Act, 1950",
  registration: "F-2179",
  pan: "AAATI0017P",
  eightyGUrn: "AAATI0017P27MB02",
};

/** Published by the temple for cheque, cash, corpus and CSR donations. */
export const DONATION_HELPLINE =
  process.env.NEXT_PUBLIC_DONATION_HELPLINE || "+91 90310 54003";

/**
 * The temple's receipt desk, printed on the foot of every acknowledgement.
 *
 * A different number from `DONATION_HELPLINE`: that one is answered by people
 * who take donations, this one by the people who hold the receipt book. Written
 * as bare ten-digit numbers because the line exists to be dialled off a printed
 * page, and that is how a donor will key it in.
 */
export const DONATION_RECEIPT_CONTACTS = (
  process.env.NEXT_PUBLIC_DONATION_RECEIPT_CONTACTS || "9031683003, 9031683001"
)
  .split(",")
  .map((number) => number.trim())
  .filter(Boolean);

/**
 * The donate page's own nav entry.
 *
 * Kept out of `MAIN_NAV` deliberately. That row is already at its width
 * budget on a 1152px header once the Hindi labels are in, and a donate link
 * buried between "Gallery" and "Vrindavan Yatra" is not how anyone finds it
 * anyway — the header renders this one as a button instead, and the footer
 * appends it to Explore.
 */
export const DONATE_NAV = { key: "donate", href: "/donate" };
