"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { CalendarCheck, Camera, CameraOff, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/site/Panel";
import { AdmitResult } from "@/components/admin/AdmitResult";
import { admitByOrderId, admitPass } from "@/app/[locale]/admin/registrations/actions";

/**
 * The gate: point the camera at pass after pass, like a cinema usher.
 *
 * Decoding uses the browser's own `BarcodeDetector` — built into Chrome on
 * Android, which is what the volunteers carry — so there is no scanning
 * library to ship. Where it is missing (iOS Safari, Firefox) the camera
 * section explains the fallback: the phone's own camera app opens the pass
 * link directly, and that page admits them just the same. The typed order ID
 * works everywhere.
 *
 * The camera never stops between people. Each code is ignored for a few
 * seconds after it is read, so a pass held in front of the lens is admitted
 * once rather than every frame.
 *
 * One scanner for every kind of pass. A course seat and a Gita festival
 * registration carry the same QR and are admitted by the same action, which
 * sends each to its own register. The `events` picker above the camera exists
 * only for the festival: a pass bought at the combined fee opens two doors, and
 * a volunteer standing at one of them says which once, at the top of their
 * shift, instead of answering a question for every person in the queue.
 *
 * Every verdict also raises a toast. The result card is the thing read at arm's
 * length, but it sits in the right-hand column, and on a phone held up to a
 * pass that column is below the camera and off screen — so a volunteer scanning
 * a queue got a buzz and no words. The toast lands over the viewfinder in the
 * colour of the outcome, which is the one place the eye already is.
 */

const SCAN_EVERY_MS = 250;
const SAME_CODE_COOLDOWN_MS = 4000;

/**
 * Every toast replaces the last rather than stacking under it: at the door the
 * only verdict that matters is the person standing in front of you, and five
 * stale cards covering the viewfinder is worse than none.
 */
const TOAST_ID = "pass-scan";

/**
 * Which colour each outcome speaks in. `richColors` is asked for per toast
 * rather than switched on for the whole site's `<Toaster>`: at a door, green
 * and red carry the message before the words do, which is not true of a
 * "coupon saved" toast elsewhere in the admin.
 */
const TOAST_KIND = {
  admitted: "success",
  already: "warning",
  wrong_event: "warning",
  choose_event: "info",
  unpaid: "error",
  not_found: "error",
  invalid: "error",
};

/* A failure stays up long enough to be read and acted on; a green one gets out
   of the way of the next pass. */
const TOAST_MS = { success: 2500, info: 6000, warning: 5000, error: 5000 };

/** Pulls { orderId, token } out of whatever a pass QR contains. */
function parsePass(raw) {
  try {
    const url = new URL(String(raw).trim());
    const match = url.pathname.match(/\/admin\/registrations\/admit\/([^/?#]+)/);
    if (!match) return null;
    return {
      orderId: decodeURIComponent(match[1]),
      token: url.searchParams.get("t") || "",
    };
  } catch {
    return null;
  }
}

function feedback(status) {
  try {
    navigator.vibrate?.(status === "admitted" ? 120 : [80, 60, 80, 60, 80]);
  } catch {
    /* Vibration is a nicety. */
  }
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const context = new Context();
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = status === "admitted" ? 880 : 220;
    gain.gain.value = 0.08;
    tone.connect(gain).connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + (status === "admitted" ? 0.12 : 0.35));
    tone.onended = () => context.close();
  } catch {
    /* So is sound. */
  }
}

/**
 * `events` is `[{ key, label }]` — the festival's events, for the door picker.
 * Empty (or absent) hides the picker entirely, which is what every other
 * scanning screen on the site wants.
 */
export function PassScanner({ events = [] }) {
  const t = useTranslations("admin");
  const locale = useLocale();

  /* "" means "work it out": one-event passes resolve themselves and a
     two-event pass is asked about on screen. A volunteer who picks an event
     here is answering that question in advance for their whole queue. */
  const [eventKey, setEventKey] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const lastRef = useRef({ value: "", at: 0 });
  const workingRef = useRef(false);

  const [supported, setSupported] = useState(null);
  const [running, setRunning] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [result, setResult] = useState(null);
  const [typed, setTyped] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [count, setCount] = useState(0);

  // Decided after mount: the server has no `window` to ask.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(typeof window !== "undefined" && "BarcodeDetector" in window);
  }, []);

  /**
   * The verdict, said three ways: the card, the buzz, and a toast over the
   * viewfinder.
   *
   * The toast's body is whatever the outcome actually knows — the name to check
   * against the face, the event the register was marked for, and for a repeat
   * scan the time it was first used. A pass that could not be read at all names
   * nobody, so that toast is its title alone rather than an empty line.
   */
  const announce = useCallback(
    (outcome) => {
      const status = outcome?.status;
      if (!status) return;

      const kind = TOAST_KIND[status] ?? "error";
      const lines = [];
      if (outcome.person?.name) lines.push(outcome.person.name);
      if (outcome.eventLabel && status !== "choose_event") lines.push(outcome.eventLabel);
      if (status === "already" && outcome.at) {
        lines.push(
          t("admit_already_at", {
            time: new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            }).format(new Date(outcome.at)),
          })
        );
      }
      if (status === "choose_event") lines.push(t("admit_choose_event_prompt"));

      toast[kind](t(`admit_${status}`), {
        id: TOAST_ID,
        description: lines.length > 0 ? lines.join(" · ") : undefined,
        duration: TOAST_MS[kind],
        richColors: true,
      });
    },
    [locale, t]
  );

  const report = useCallback(
    (outcome) => {
      setResult(outcome);
      feedback(outcome?.status);
      if (outcome?.status === "admitted") setCount((current) => current + 1);
      announce(outcome);
    },
    [announce]
  );

  const handleCode = useCallback(
    async (raw) => {
      const now = Date.now();
      if (raw === lastRef.current.value && now - lastRef.current.at < SAME_CODE_COOLDOWN_MS) return;
      lastRef.current = { value: raw, at: now };

      const pass = parsePass(raw);
      if (!pass) {
        report({ status: "invalid" });
        return;
      }

      workingRef.current = true;
      try {
        report(await admitPass(pass.orderId, pass.token, locale, eventKey || null));
      } catch {
        report({ status: "invalid" });
      } finally {
        workingRef.current = false;
      }
    },
    [locale, report, eventKey]
  );

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setRunning(false);
  }, []);

  const start = useCallback(async () => {
    setCameraError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setRunning(true);
    } catch {
      setCameraError(true);
      /* Said twice on purpose: the message in the dark viewfinder explains the
         fix, and the toast is what a volunteer who already tapped away from
         the frame actually notices. */
      toast.error(t("scan_camera_error"), { id: TOAST_ID, richColors: true });
      stop();
    }
  }, [stop, t]);

  /* The scan loop, alive only while the camera is. */
  useEffect(() => {
    if (!running || !supported) return;
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    let cancelled = false;

    const id = setInterval(async () => {
      const video = videoRef.current;
      if (cancelled || workingRef.current || !video || video.readyState < 2) return;
      try {
        const codes = await detector.detect(video);
        if (!cancelled && codes[0]?.rawValue) handleCode(codes[0].rawValue);
      } catch {
        /* A frame that could not be read; the next one will be. */
      }
    }, SCAN_EVERY_MS);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [running, supported, handleCode]);

  useEffect(() => stop, [stop]);

  async function onTyped(event) {
    event.preventDefault();
    const value = typed.trim().toUpperCase();
    if (!value) return;
    setSubmitting(true);
    try {
      report(await admitByOrderId(value, locale, eventKey || null));
      setTyped("");
    } catch {
      report({ status: "invalid" });
    } finally {
      setSubmitting(false);
    }
  }

  /**
   * The volunteer tapping one of the two event buttons on the result card.
   *
   * It re-sends the same admission with the event named rather than storing the
   * answer: the next person in the queue may hold a one-event pass, and a
   * remembered choice would quietly start marking the wrong register.
   */
  async function pickEvent(chosen) {
    const person = result?.person;
    if (!person?.orderId) return;
    setSubmitting(true);
    try {
      report(await admitByOrderId(person.orderId, locale, chosen));
    } catch {
      report({ status: "invalid" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-5">
        {events.length > 1 && (
          <Panel className="p-4">
            <fieldset>
              <legend className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CalendarCheck className="size-4 text-muted-foreground" aria-hidden="true" />
                {t("scan_event_label")}
              </legend>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("scan_event_hint")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[{ key: "", label: t("scan_event_auto") }, ...events].map((option) => (
                  <label
                    key={option.key || "auto"}
                    className="cursor-pointer rounded-full border border-border px-3.5 py-2 text-sm font-medium transition-colors has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <input
                      type="radio"
                      name="scan-event"
                      value={option.key}
                      checked={eventKey === option.key}
                      onChange={() => setEventKey(option.key)}
                      className="sr-only"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </Panel>
        )}
        <Panel className="overflow-hidden p-0">
          <div className="relative aspect-square w-full bg-black sm:aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={running ? "size-full object-cover" : "hidden"}
            />
            {running ? (
              <div
                className="pointer-events-none absolute inset-[18%] rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
                aria-hidden="true"
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/80">
                <div>
                  <Camera className="mx-auto size-10 opacity-70" aria-hidden="true" />
                  <p className="mt-3 max-w-xs text-sm">
                    {supported === false
                      ? t("scan_unsupported")
                      : cameraError
                        ? t("scan_camera_error")
                        : t("scan_idle")}
                  </p>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 p-4">
            <p className="text-sm text-muted-foreground tabular-nums">
              {t("scan_count", { count })}
            </p>
            {running ? (
              <Button variant="outline" className="rounded-full" onClick={stop}>
                <CameraOff className="size-4" aria-hidden="true" />
                {t("scan_stop")}
              </Button>
            ) : (
              <Button className="rounded-full" onClick={start} disabled={supported === false}>
                <Camera className="size-4" aria-hidden="true" />
                {t("scan_start")}
              </Button>
            )}
          </div>
        </Panel>

        <Panel className="p-4">
          <form onSubmit={onTyped} className="flex flex-col gap-2">
            <label htmlFor="typed-order" className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Keyboard className="size-4 text-muted-foreground" aria-hidden="true" />
              {t("scan_type_label")}
            </label>
            <div className="flex gap-2">
              <Input
                id="typed-order"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder="DYS-101"
                autoCapitalize="characters"
                autoComplete="off"
                className="h-10 font-mono uppercase"
              />
              <Button type="submit" className="h-10 rounded-lg" disabled={submitting || !typed.trim()}>
                {t("scan_type_submit")}
              </Button>
            </div>
          </form>
        </Panel>
      </div>

      <div className="lg:sticky lg:top-24">
        {result ? (
          <AdmitResult result={result} onPickEvent={pickEvent} busy={submitting} />
        ) : (
          <Panel className="p-8 text-center text-sm text-muted-foreground">{t("scan_waiting")}</Panel>
        )}
      </div>
    </div>
  );
}
