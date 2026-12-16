"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LoaderCircle, OctagonX } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/site/Modal";
import { Button } from "@/components/ui/button";
import { startSubscription } from "@/lib/payments/subscribe";

const KNOWN_ERRORS = [
  "rate_limited",
  "not_found",
  "payment_unavailable",
  "cancel_failed",
  "network",
  "generic",
];

/**
 * Stopping a pledge, from the pledge's own page.
 *
 * Two deliberate choices about how this behaves, both of which cut against
 * what a subscription product would normally do.
 *
 * It confirms once, and asks nothing. The dialog states what will happen and
 * offers two buttons; there is no "are you sure?" chain, no survey of why, and
 * no counter-offer to reduce the amount instead. A donor who has decided to
 * stop giving to a temple should not have to argue with a web page about it,
 * and a retention flow here would cost more trust than it ever saved in
 * mandates — people talk about how easy a temple made it to stop.
 *
 * It treats "already stopped" as success. The server answers `alreadyStopped`
 * when Razorpay has no live mandate left — a double tap, a second tab, a bank
 * that halted it in the meantime — and the donor is told it is off, because it
 * is. A red error over a standing order that genuinely is not running would
 * send somebody to the helpline for nothing.
 */
export function NityaCancelButton({ orderId, token }) {
  const t = useTranslations("donate.nitya.manage");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function stop() {
    setBusy(true);

    let response;
    let result;
    try {
      response = await fetch("/api/donations/nitya/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, token }),
      });
      result = await response.json().catch(() => null);
    } catch {
      setBusy(false);
      toast.error(t("errors.network"));
      return;
    }

    setBusy(false);

    if (!response.ok || !result?.ok) {
      const key = KNOWN_ERRORS.includes(result?.error) ? result.error : "generic";
      toast.error(t(`errors.${key}`));
      return;
    }

    setAsking(false);
    toast.success(t("stopped_toast"));
    /* Re-render the server component so the page's status, next-charge date
       and this button all come back from the database rather than being
       patched in the browser — the row is the authority on what Razorpay
       just confirmed. */
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="lg"
        onClick={() => setAsking(true)}
        className="rounded-full text-muted-foreground hover:text-destructive"
      >
        <OctagonX className="size-4" aria-hidden="true" />
        {t("stop")}
      </Button>

      <Modal
        open={asking}
        // Not while the request is in flight: a dialog that vanished mid-cancel
        // would leave the donor unsure whether it went through.
        onOpenChange={(next) => !busy && setAsking(next)}
        title={t("confirm_title")}
        description={t("confirm_body")}
      >
        <div className="flex flex-col gap-2.5 pt-2 sm:flex-row-reverse">
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={stop}
            className="h-11 flex-1 rounded-full font-semibold"
          >
            {busy ? (
              <>
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                {t("stopping")}
              </>
            ) : (
              t("confirm_stop")
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => setAsking(false)}
            className="h-11 flex-1 rounded-full"
          >
            {t("confirm_keep")}
          </Button>
        </div>
      </Modal>
    </>
  );
}

/**
 * Finishing an authorisation that was never completed.
 *
 * A pledge sits `pending` when the donor closed Razorpay's mandate screen or
 * lost signal on the way to their UPI app. The row and the mandate both still
 * exist, so there is nothing to recreate — this reopens the same mandate for
 * the same pledge, which is why it takes the checkout options rather than
 * posting to the create route again and minting a second one.
 */
export function NityaResumeButton({ checkout, statusUrl, label }) {
  const t = useTranslations("donate.nitya.manage");
  const [busy, setBusy] = useState(false);

  async function resume() {
    setBusy(true);
    const outcome = await startSubscription({ checkout, statusUrl });
    // On success the browser is already leaving, so the button stays busy.
    if (outcome.ok) return;
    setBusy(false);
    if (outcome.cancelled) return;
    toast.error(t(`errors.${KNOWN_ERRORS.includes(outcome.error) ? outcome.error : "generic"}`));
  }

  return (
    <Button
      type="button"
      animatedBorder
      disabled={busy}
      onClick={resume}
      className="h-12 w-full rounded-full text-base font-semibold shadow-lg shadow-primary/25"
    >
      {busy ? (
        <>
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          {t("resuming")}
        </>
      ) : (
        label
      )}
    </Button>
  );
}
