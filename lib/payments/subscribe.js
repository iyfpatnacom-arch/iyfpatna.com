/**
 * Browser-side half of the mandate handoff.
 *
 * The recurring twin of `redirect.js`, and much smaller than it, because
 * almost everything that file does has no counterpart here: there is no second
 * gateway to POST a form to, no simulate mode (a mandate cannot be faked — see
 * the note in /api/donations/nitya/create), and no separate initiate call,
 * since the checkout options are minted by the create route in one round trip.
 *
 * What is left is the part that matters: load Razorpay's script, open the
 * mandate screen with `subscription_id`, and let `redirect: true` carry the
 * donor to our callback when their bank is done with them. The redirect round
 * trip is not optional here — a UPI AutoPay mandate is approved inside the
 * donor's UPI app, which means leaving the browser entirely, and an in-page
 * JavaScript handler would simply not be there when they came back.
 */

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let checkoutScript = null;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  checkoutScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () =>
      window.Razorpay ? resolve(window.Razorpay) : reject(new Error("no Razorpay"));
    script.onerror = () => reject(new Error("checkout script failed to load"));
    document.head.appendChild(script);
  }).catch((error) => {
    // Let the next tap try again rather than caching the failure.
    checkoutScript = null;
    throw error;
  });
  return checkoutScript;
}

/**
 * Opens the mandate screen for a pledge that has already been created.
 *
 * `checkout` is exactly what the server built — nothing here adds to it or
 * reads an amount out of it, so the browser cannot influence what the donor is
 * asked to authorise.
 *
 * On success the browser is already navigating away, so callers should leave
 * their loading state on. `cancelled` means the donor dismissed the mandate
 * screen; the pledge row survives that and its own page offers to finish.
 */
export async function startSubscription({ checkout, statusUrl }) {
  if (!checkout?.subscription_id) {
    /* No mandate to authorise, but the pledge row exists — send them to its
       page, which explains what is missing, rather than to a dead end. */
    if (statusUrl) {
      window.location.assign(statusUrl);
      return { ok: true };
    }
    return { ok: false, error: "generic" };
  }

  let Razorpay;
  try {
    Razorpay = await loadCheckout();
  } catch {
    return { ok: false, error: "network" };
  }

  // Resolves only if the donor closes the mandate screen; a finished
  // authorisation leaves the page for callback_url instead.
  return new Promise((resolve) => {
    const instance = new Razorpay({
      ...checkout,
      redirect: true,
      modal: { ondismiss: () => resolve({ ok: false, cancelled: true }) },
    });
    instance.open();
  });
}
