/**
 * The email sent once, when a monthly mandate goes live.
 *
 * Headed ISKCON Patna like the donation receipt and for the same reason — the
 * trust receives the money, the youth wing only collects it.
 *
 * It is not a receipt and must not read like one. Nothing has necessarily been
 * charged when this goes out: the donor has authorised their bank, and the
 * first rupee may arrive minutes later or on next month's date. So this mail
 * does exactly three jobs, in this order of importance:
 *
 *   says what was authorised, in the donor's own numbers — the amount, the day
 *   of the month, and the per-day figure they chose it by;
 *   says how to stop it, with the link, in the body rather than in a footnote;
 *   says that each charge brings its own 80G receipt, so the absence of one
 *   attached to *this* mail is not a mistake they need to chase.
 *
 * The cancellation link being prominent is a deliberate choice rather than an
 * oversight about conversion. A standing order the donor cannot find the end
 * of is the thing that makes people refuse to start one, and a temple that
 * buries it has borrowed against its own trust to keep a mandate it was going
 * to lose anyway.
 */

/** Everything interpolated here is user input or copy — escape all of it. */
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const COPY = {
  en: {
    subject: (amount) => `Your monthly nitya seva of ${amount} is set up`,
    heading: "Your nitya seva has begun",
    greeting: (name) => `Hare Krishna ${name},`,
    body: "Your bank has approved the monthly instruction, and from now on your offering reaches the temple on its own every month. Nothing more is needed from you.",
    orderId: "Pledge number",
    amount: "Every month",
    perDay: "Which is",
    nextCharge: "First collection on",
    seva: "Seva",
    sevaValue: "Nitya Seva — daily worship, prasadam and temple upkeep",
    manage: "View or stop this pledge",
    receiptNote:
      "An 80G receipt is emailed to you separately for every month that is collected — this message is the confirmation of the instruction itself, not a receipt.",
    cancelNote:
      "You can stop this at any time, from the pledge page above. No reason is needed and nothing further is collected after you do.",
    footer: "ISKCON Patna — International Society for Krishna Consciousness (ISKCON), Patna.",
  },
  hi: {
    subject: (amount) => `आपकी ${amount} मासिक नित्य सेवा आरम्भ हो गई`,
    heading: "आपकी नित्य सेवा आरम्भ हो गई",
    greeting: (name) => `हरे कृष्ण ${name},`,
    body: "आपके बैंक ने मासिक निर्देश स्वीकृत कर दिया है। अब हर माह आपकी भेंट स्वयं मंदिर तक पहुँचती रहेगी — आपको और कुछ नहीं करना है।",
    orderId: "संकल्प संख्या",
    amount: "हर माह",
    perDay: "अर्थात्",
    nextCharge: "पहली कटौती",
    seva: "सेवा",
    sevaValue: "नित्य सेवा — नित्य सेवा-पूजा, प्रसाद और मंदिर की व्यवस्था",
    manage: "संकल्प देखें या बंद करें",
    receiptNote:
      "जिस-जिस माह राशि प्राप्त होगी, उसकी 80G रसीद आपको अलग से ईमेल की जाएगी — यह संदेश केवल निर्देश की पुष्टि है, रसीद नहीं।",
    cancelNote:
      "आप इसे कभी भी ऊपर दिए गए संकल्प पृष्ठ से बंद कर सकते हैं। कोई कारण बताने की आवश्यकता नहीं, और बंद करने के बाद कुछ भी नहीं काटा जाएगा।",
    footer: "इस्कॉन पटना — श्री श्री राधा बाँके बिहारी मंदिर, बुद्ध मार्ग, पटना।",
  },
};

export function renderNityaPledgeEmail({
  locale,
  name,
  orderId,
  amount,
  perDay,
  nextCharge,
  manageUrl,
}) {
  const c = COPY[locale] || COPY.hi;

  const row = (label, value) =>
    value
      ? `<tr><td style="color:#F2A63B;padding:6px 16px 6px 0;font-size:14px;white-space:nowrap;vertical-align:top;">${esc(label)}</td><td style="padding:6px 0;font-size:14px;">${esc(value)}</td></tr>`
      : "";

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#100A06;color:#FBF4EA;padding:32px;">
      <div style="max-width:520px;margin:0 auto;">
        <p style="color:#F2A63B;font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 8px;">ISKCON Patna</p>
        <h1 style="color:#FBF4EA;font-size:24px;margin:0 0 20px;">${esc(c.heading)}</h1>
        <p style="margin:0 0 8px;">${esc(c.greeting(name))}</p>
        <p style="margin:0 0 16px;color:rgba(251,244,234,.8);">${esc(c.body)}</p>
        <table style="margin:0 0 24px;border-collapse:collapse;">
          ${row(c.orderId, orderId)}
          ${row(c.seva, c.sevaValue)}
          ${row(c.amount, amount)}
          ${row(c.perDay, perDay)}
          ${row(c.nextCharge, nextCharge)}
        </table>
        <div style="margin-top:8px;">
          <a href="${esc(manageUrl)}" style="display:inline-block;background:#F2A63B;color:#100A06;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:999px;margin:6px 8px 6px 0;">${esc(c.manage)}</a>
        </div>
        <p style="margin:24px 0 0;padding:14px 16px;border:1px solid rgba(242,166,59,.35);border-radius:12px;color:rgba(251,244,234,.75);font-size:13px;line-height:1.6;">${esc(c.receiptNote)}</p>
        <p style="margin:12px 0 0;color:rgba(251,244,234,.6);font-size:13px;line-height:1.6;">${esc(c.cancelNote)}</p>
        <p style="color:rgba(251,244,234,.55);font-size:12px;margin-top:28px;">${esc(c.footer)}</p>
      </div>
    </div>
  `;

  return { subject: c.subject(amount), html };
}
