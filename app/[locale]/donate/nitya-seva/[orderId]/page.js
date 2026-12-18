import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  Ban,
  CalendarClock,
  CircleAlert,
  CircleCheck,
  Clock3,
  FileText,
  HandHeart,
  Repeat,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { dbConnect } from "@/lib/db/connect";
import { getOptionalAuth } from "@/lib/auth-config";
import NityaPledge from "@/models/NityaPledge";
import { formatINR } from "@/lib/courses/catalog";
import { isCancellable, isExactPerDay, perDayFor } from "@/lib/donations/nitya";
import { ORG } from "@/lib/site-config";
import { gatewayConfig } from "@/lib/payments/gateways";
import { buildSubscriptionCheckout } from "@/lib/payments/subscriptions";
import {
  absoluteUrl,
  orderToken,
  pledgeStatusPath,
  receiptPath,
  verifyOrderToken,
} from "@/lib/payments/order-link";
import { receiptFilename } from "@/lib/payments/pdf";
import { ReceiptDownload } from "@/components/payments/ReceiptDownload";
import { Panel } from "@/components/site/Panel";
import {
  NityaCancelButton,
  NityaCopyLink,
  NityaResumeButton,
} from "@/components/donate/NityaManage";

/**
 * A pledge's own page — the confirmation after authorising, the place to
 * finish an authorisation that was interrupted, and the place to stop.
 *
 * Reached by a signed link (?t=…) from the Razorpay callback, the welcome
 * email and the form itself. A signed-in member can also open their own
 * pledges without the token. Anyone else gets a 404, whether or not the pledge
 * exists — this page names a person with their phone, email and postal
 * address, it carries the button that cancels their standing order, and
 * NS-101 is a number anyone can count to.
 *
 * The thing this page is most careful about is not claiming money it has not
 * received. A mandate going live is not a donation: a donor who authorises on
 * the 2nd may not be charged until the 14th. So the headline is about the
 * *instruction* until `collected.count` says a rupee has actually arrived, and
 * only then does it start reporting what has been given. Everywhere else on
 * this site "success" and "paid" are the same word; here they are not.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { orderId } = await params;
  return { title: orderId, robots: { index: false, follow: false } };
}

const PRESENTATION = {
  active: {
    Icon: CircleCheck,
    bubble: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    glow: "bg-emerald-400/20",
  },
  pending: {
    Icon: Clock3,
    bubble: "bg-primary/15 text-primary",
    glow: "bg-brand-gold/20",
  },
  halted: {
    Icon: CircleAlert,
    bubble: "bg-destructive/12 text-destructive",
    glow: "bg-destructive/10",
  },
  cancelled: {
    Icon: Ban,
    bubble: "bg-muted text-muted-foreground",
    glow: "bg-brand-gold/10",
  },
  completed: {
    Icon: CircleCheck,
    bubble: "bg-primary/15 text-primary",
    glow: "bg-brand-gold/20",
  },
};

function Row({ label, value, mono }) {
  if (!value) return null;
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-3 last:border-0">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd
        className={`min-w-0 text-end text-sm font-semibold ${mono ? "font-mono tracking-tight" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

export default async function NityaPledgePage({ params, searchParams }) {
  const { locale, orderId } = await params;
  const { t: token } = await searchParams;
  setRequestLocale(locale);

  await dbConnect();
  const pledge = await NityaPledge.findOne({ orderId }).lean();
  if (!pledge) notFound();

  let allowed = await verifyOrderToken(orderId, token);
  if (!allowed && pledge.clerkId) {
    const { userId } = await getOptionalAuth();
    allowed = Boolean(userId) && userId === pledge.clerkId;
  }
  if (!allowed) notFound();

  const t = await getTranslations("donate.nitya.pledge");
  const tManage = await getTranslations("donate.nitya");

  const status = pledge.subscription?.status || "pending";
  const view = PRESENTATION[status] ?? PRESENTATION.pending;

  const collectedCount = pledge.collected?.count || 0;
  const hasGiven = collectedCount > 0;

  /*
   * "Set up" and "giving" are two different headlines.
   *
   * An active mandate that has not been charged yet says the instruction is
   * registered and names the date. One that has says how much has reached the
   * temple and over how many months. Collapsing the two into "thank you for
   * your donation" would thank somebody for money the bank has not moved.
   */
  const headingKey = hasGiven ? `${status}_giving` : status;

  const perDay = pledge.perDay || perDayFor(pledge.amount);
  const date = (value) =>
    value
      ? new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
          dateStyle: "medium",
          timeZone: "Asia/Kolkata",
        }).format(new Date(value))
      : null;

  /* The latest month's 80G receipt. Each charge is an ordinary donation with a
     receipt of its own (see `nitya-settle.js`), so this is the same signed
     /api/receipt link a one-time gift gets — nothing bespoke. */
  const latestDonation = pledge.collected?.lastDonationOrderId || null;
  const latestReceipt = latestDonation ? await receiptPath(latestDonation) : null;

  /*
   * An unfinished authorisation gets the mandate screen offered again.
   *
   * The same mandate, not a new one: `subscriptionId` already exists on the
   * row, so the checkout is rebuilt around it rather than minted afresh. A
   * second mandate for the same pledge would be two standing instructions at
   * the donor's bank, and the donor would find that out by being charged
   * twice.
   */
  const config = status === "pending" ? gatewayConfig("razorpay") : null;
  const resumeCheckout =
    config && pledge.subscription?.subscriptionId
      ? buildSubscriptionCheckout(
          {
            orderId: pledge.orderId,
            description: `Nitya Seva — ₹${pledge.amount}/month`,
            prefill: { name: pledge.name, email: pledge.email, phone: pledge.phone },
          },
          { id: pledge.subscription.subscriptionId },
          { lang: locale, config },
        )
      : null;

  const [cancelToken, statusUrl] = await Promise.all([
    isCancellable(status) ? orderToken(orderId) : null,
    pledgeStatusPath(orderId, locale),
  ]);

  const firstName = pledge.name.split(" ")[0];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <Link
        href="/donate/nitya-seva"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        {tManage("title")}
      </Link>

      {/* ------------------------------------------------------- headline */}
      <div className="relative mt-6 text-center">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute start-1/2 top-0 size-32 -translate-x-1/2 rounded-full blur-3xl ${view.glow}`}
        />
        <div
          className={`relative mx-auto grid size-14 place-items-center rounded-full ${view.bubble}`}
        >
          <view.Icon className="size-7" aria-hidden="true" />
        </div>
        <h1 className="relative mt-5 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {t(`${headingKey}.title`, { name: firstName })}
        </h1>
        <p className="relative mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          {t(`${headingKey}.body`, {
            amount: formatINR(pledge.amount),
            months: collectedCount,
            total: formatINR(pledge.collected?.amount || 0),
          })}
        </p>
      </div>

      {/* --------------------------------------------------- the numbers */}
      <Panel className="mt-8 p-5 sm:p-6">
        <dl>
          <Row label={t("order_id")} value={pledge.orderId} mono />
          <Row
            label={t("per_day")}
            value={
              isExactPerDay(pledge.amount)
                ? formatINR(perDay)
                : t("about", { amount: formatINR(perDay) })
            }
          />
          <Row label={t("per_month")} value={formatINR(pledge.amount)} />
          <Row
            label={t("started")}
            value={date(pledge.subscription?.activatedAt || pledge.createdAt)}
          />
          {/* Only while something is actually expected. A cancelled pledge
              showing a "next collection" date would be the page contradicting
              the headline directly above it. */}
          {status === "active" && (
            <Row label={t("next_charge")} value={date(pledge.subscription?.nextChargeAt)} />
          )}
          {hasGiven && (
            <>
              <Row
                label={t("collected")}
                value={t("collected_value", {
                  total: formatINR(pledge.collected?.amount || 0),
                  months: collectedCount,
                })}
              />
              <Row label={t("last_charge")} value={date(pledge.collected?.lastChargeAt)} />
            </>
          )}
          {status === "cancelled" && (
            <Row label={t("stopped_on")} value={date(pledge.subscription?.cancelledAt)} />
          )}
        </dl>
      </Panel>

      {/* ------------------------------------------- what happens next */}
      {status === "pending" && resumeCheckout && (
        <div className="mt-6">
          <NityaResumeButton
            checkout={resumeCheckout}
            statusUrl={statusUrl}
            label={t("resume_cta")}
          />
          <p className="mt-2.5 text-center text-xs leading-relaxed text-muted-foreground">
            {t("resume_note")}
          </p>
        </div>
      )}

      {status === "halted" && (
        <div className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
            {t("halted_title")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("halted_body")}
          </p>
          {pledge.subscription?.failureMessage && (
            <p className="mt-2 text-xs text-muted-foreground/80">
              {pledge.subscription.failureMessage}
            </p>
          )}
        </div>
      )}

      {/* ------------------------------------------------------ this link */}
      <div className="mt-6">
        <NityaCopyLink url={absoluteUrl(statusUrl)} />
      </div>

      {/* ------------------------------------------------------- receipt */}
      {latestReceipt && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
            {t("receipt_title")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("receipt_body")}
          </p>
          {/* Auto-taken on arrival, as a one-time donation's receipt is, so the
              two kinds of gift behave the same way; `ReceiptDownload` keys the
              once-per-session guard on the filename, so a donor reopening their
              pledge next month gets that month's receipt and not this one
              again. */}
          <div className="mt-3">
            <ReceiptDownload
              url={latestReceipt}
              filename={receiptFilename({ orderId: latestDonation })}
              auto
              label={t("receipt_cta", { orderId: latestDonation })}
              autoNote={t("receipt_auto")}
            />
          </div>
        </div>
      )}

      {/* -------------------------------------------------------- actions */}
      <div className="mt-8 flex flex-col items-center gap-3">
        {isCancellable(status) && cancelToken && (
          <NityaCancelButton orderId={pledge.orderId} token={cancelToken} />
        )}

        {/* A stopped pledge is offered a way back, and a way to give once. */}
        {!isCancellable(status) && (
          <Link
            href="/donate/nitya-seva"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-4"
          >
            <Repeat className="size-3.5" aria-hidden="true" />
            {t("restart_cta")}
          </Link>
        )}

        <Link
          href="/donate"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
        >
          <HandHeart className="size-3.5" aria-hidden="true" />
          {t("one_time_cta")}
        </Link>
      </div>

      <p className="mt-10 flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-muted-foreground/80">
        <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {t("keep_link", { org: ORG.parent })}
      </p>
    </div>
  );
}
