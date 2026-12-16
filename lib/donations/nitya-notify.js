import { Resend } from "resend";
import { formatINR } from "@/lib/courses/catalog";
import { absoluteUrl, pledgeStatusPath } from "@/lib/payments/order-link";
import { renderNityaPledgeEmail } from "@/lib/notifications/templates/email/nityaPledge";

const FROM = process.env.RESEND_FROM_EMAIL || "IYF Patna <onboarding@resend.dev>";

/**
 * The one email a pledge sends on its own behalf.
 *
 * Every *other* message a nitya seva donor gets is an ordinary donation
 * receipt, sent by `sendDonationConfirmation` for the charge that produced it
 * — which is the point of recording charges as donations. This one exists
 * because there is a moment nothing else covers: the mandate is authorised and
 * no money has moved yet, and a donor who has just told their bank to pay a
 * temple every month for ten years deserves to be told, in writing, exactly
 * what they authorised and exactly how to stop it.
 *
 * Never throws. It runs on the authorisation-callback path with the donor's
 * browser mid-redirect, and a mail outage must never turn a successfully
 * registered mandate into an error page. The outcome is returned so the caller
 * can record it on the pledge.
 *
 * No attachment, deliberately. There is no 80G receipt to attach — nothing has
 * been received — and attaching a hopeful one would be the temple certifying a
 * donation it has not been given.
 */
export async function sendPledgeWelcome(pledge) {
  try {
    const locale = pledge.locale === "en" ? "en" : "hi";
    const manage = await pledgeStatusPath(pledge.orderId, locale);

    const date = (value) =>
      value
        ? new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
            dateStyle: "medium",
            timeZone: "Asia/Kolkata",
          }).format(new Date(value))
        : null;

    const { subject, html } = renderNityaPledgeEmail({
      locale,
      name: pledge.name,
      orderId: pledge.orderId,
      amount: formatINR(pledge.amount),
      /* The figure the donor actually chose this by. A mandate screen says
         "₹1,530 monthly"; the reason they said yes was "₹51 a day", and the
         confirmation should speak in the terms the decision was made in. */
      perDay: `${formatINR(pledge.perDay)} ${locale === "hi" ? "प्रतिदिन" : "a day"}`,
      nextCharge: date(pledge.subscription?.nextChargeAt),
      manageUrl: absoluteUrl(manage),
    });

    if (!process.env.RESEND_API_KEY) {
      console.log(
        `[notifications:email] RESEND_API_KEY not set — logging instead of sending. To: ${pledge.email}, Subject: ${subject}`,
      );
      return { ok: true, logged: true };
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: FROM,
      to: pledge.email,
      subject,
      html,
    });
    if (error) throw new Error(error.message || "Resend send failed");
    return { ok: true };
  } catch (error) {
    console.error("[notifications:email] nitya pledge welcome failed", error);
    return { ok: false, error: String(error?.message || error).slice(0, 300) };
  }
}
