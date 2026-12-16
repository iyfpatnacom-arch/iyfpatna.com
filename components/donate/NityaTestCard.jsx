import { FlaskConical } from "lucide-react";
import { PledgeButton } from "@/components/donate/NityaProvider";
import { TEST_PLEDGE_AMOUNT, NITYA_TEST_FLAG } from "@/lib/donations/nitya";

/**
 * The ₹1 pledge, for testing the mandate end to end on the live gateway.
 *
 * Rendered only while `donations.nitya_test_tier` is on, and the page is the
 * only caller — nothing here re-checks the flag, because a component that
 * quietly disagreed with the page about whether it should exist would be worse
 * than one that is simply not rendered. The amount it asks for is refused by
 * `/api/donations/nitya/create` unless that same flag is on when the request
 * arrives, so the switch holds even if this card is left on a cached page.
 *
 * ── Why it looks like scaffolding ──
 *
 * Because it is. Everything else in the tier row is dressed as a seva: a
 * lotus, a corner sprig, a figure in rupees a day. This one gets a dashed
 * amber border, a lab flask, an English-only label and the flag's own key
 * printed on it, so that anybody who finds it on the live site — a donor, a
 * trustee, the person who forgot to switch it off — can tell instantly that it
 * is not an offering and can see exactly which switch retires it. A test
 * affordance that is easy to mistake for a real product is the whole failure
 * mode worth designing against here.
 *
 * It is also why none of this text goes through next-intl. These words are for
 * whoever is running the test, never for a donor, and two more message keys in
 * both locales would be two more things to keep in step for a card that should
 * spend most of its life switched off.
 *
 * ── What a test run actually leaves behind ──
 *
 * A real mandate on the temple's real Razorpay account, and one real ₹1
 * `Donation` row for every month it is left running, each with an 80G receipt
 * of its own. Both are stamped `test: true` (see `models/NityaPledge.js`), so
 * the way to clean up afterwards is to cancel the pledge from its own page and
 * then clear `{ "recurring.test": true }` from the donations.
 */
export function NityaTestCard() {
  return (
    <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-dashed border-amber-500/60 bg-amber-500/8 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400"
        >
          <FlaskConical className="size-[18px]" />
        </span>
        <div>
          <p className="text-sm font-semibold tracking-tight text-foreground">
            Test pledge — ₹{TEST_PLEDGE_AMOUNT} per month
          </p>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            Registers a real mandate on the live Razorpay account so the
            authorisation, the monthly charge webhook and the receipt can be
            checked for real. Visible only while{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
              {NITYA_TEST_FLAG}
            </code>{" "}
            is on in /admin/flags — switch it off when the test is done.
          </p>
        </div>
      </div>

      <PledgeButton
        test
        amount={TEST_PLEDGE_AMOUNT}
        size="default"
        variant="outline"
        className="shrink-0 border-amber-500/60 text-amber-800 hover:bg-amber-500/15 dark:text-amber-300"
      >
        Start ₹{TEST_PLEDGE_AMOUNT} test
      </PledgeButton>
    </div>
  );
}
