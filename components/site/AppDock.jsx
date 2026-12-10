"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { Show, SignInButton } from "@clerk/nextjs";
import { Home, CalendarDays, Gamepad2, PartyPopper, CircleUser } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { AccountMenu } from "@/components/site/AccountMenu";
import { cn } from "@/lib/utils";

/* Four destinations and then the account, which is not a destination — see
   <AccountSlot>. The Profile tab that used to be fifth here pointed at
   /dashboard, and on a signed-in phone it sat under a Clerk avatar in the
   header that opened a menu to the same place. The avatar won: it is the
   control people already know, and it carries sign-out, which a link cannot.
   /dashboard is the first item inside it. */
const DOCK_ITEMS = [
  { href: "/", key: "home", Icon: Home },
  { href: "/programs", key: "programs", Icon: CalendarDays },
  { href: "/playground", key: "playground", Icon: Gamepad2 },
  { href: "/festivals", key: "festivals", Icon: PartyPopper },
];

/* Shared by the four tabs and the account slot, so the fifth column lines up
   with the other four instead of being a button that happens to be near
   them. */
const SLOT =
  "relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-0.5 py-1.5 transition-transform duration-150 active:scale-[0.94]";
const SLOT_LABEL =
  "relative z-10 w-full truncate text-center text-[11px] leading-none font-semibold";
/* For whatever fills the account slot once Clerk has decided which of the two
   it is. The slot itself is always in the row, reserving its fifth of the
   width; only its contents wait. */
const SLOT_FILL =
  "absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl transition-transform duration-150 active:scale-[0.94]";

export function AppDock({ clerkConfigured = false }) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const items = DOCK_ITEMS;
  const mantra = tc("maha_mantra");

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 w-full max-w-full select-none border-t border-border bg-background/95 backdrop-blur-lg md:hidden"
      style={{
        // The blurred surface runs to the physical bottom edge and the row is
        // pushed up off the home indicator — the native tab-bar arrangement.
        // Needs `viewportFit: "cover"` in the layout's viewport export, or iOS
        // reports 0 here and the bar sits under the indicator.
        paddingBottom: "env(safe-area-inset-bottom)",
        // Own compositor layer. Without it iOS Safari repaints the backdrop
        // blur a frame behind momentum scroll and the bar visibly drifts.
        transform: "translateZ(0)",
        // Suppress the double-tap-to-zoom delay and the grey tap flash, both of
        // which read as web-page behaviour rather than app behaviour.
        touchAction: "manipulation",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {/* Mantra ticker. Two identical copies ride in one `w-max` track and the
          keyframe shifts it 50% — copy two arrives exactly where copy one
          began, so the loop has no seam. `overflow-hidden` here is load-bearing:
          the track is deliberately wider than the screen. */}
      <div className="marquee-mask overflow-hidden border-b border-border/60 bg-muted/40 py-[3px]">
        <div className="marquee-track" aria-hidden="true">
          {[0, 1].map((copy) => (
            <span
              key={copy}
              className="shrink-0 px-3 text-[9px] font-semibold whitespace-nowrap text-muted-foreground"
            >
              {mantra}
              <span className="px-3 text-muted-foreground/50">·</span>
            </span>
          ))}
        </div>
        {/* The visible copies are duplicated and clipped; give assistive tech
            one clean reading instead. */}
        <span className="sr-only">{mantra}</span>
      </div>

      <nav
        aria-label={t("primary_nav")}
        className="flex w-full items-stretch px-1 py-1.5"
      >
        {items.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              // `min-w-0` is the fix for the horizontal scroll: flex items
              // default to `min-width: auto`, so a long label ("Playground",
              // "प्लेग्राउंड") refused to shrink and pushed the row wider than
              // the viewport.
              className={SLOT}
            >
              {active && (
                <motion.span
                  layoutId="dock-active"
                  className="absolute inset-0 rounded-md "
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <item.Icon
                className={cn(
                  "relative z-10 h-5 w-5 shrink-0",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              />
              <span
                className={cn(
                  SLOT_LABEL,
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {t(item.key)}
              </span>
            </Link>
          );
        })}

        <AccountSlot clerkConfigured={clerkConfigured} />
      </nav>
    </div>
  );
}

/**
 * The dock's fifth column: the account.
 *
 * Three states, and the column is filled in all of them — a dock that drops
 * from five tabs to four the moment somebody signs out would re-space the
 * other four under their thumb.
 *
 *   signed in  — Clerk's avatar, opening the same menu the header shows from
 *                `md` up, with Profile and sign-out in it;
 *   signed out — the same slot, but it opens the sign-in modal;
 *   no keys    — the plain /dashboard link this column used to be, because
 *                on a keyless deploy there is no Clerk context to read and
 *                nothing here may touch it.
 *
 * The avatar is `size-5` to match the lucide icons beside it: Clerk's default
 * is 28px, which would have made this column visibly taller than the rest of
 * the row.
 */
function AccountSlot({ clerkConfigured }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  if (!clerkConfigured) {
    const active = pathname.startsWith("/dashboard");
    return (
      <Link
        href="/dashboard"
        aria-current={active ? "page" : undefined}
        className={SLOT}
      >
        <CircleUser
          className={cn(
            "relative z-10 h-5 w-5 shrink-0",
            active ? "text-primary" : "text-muted-foreground"
          )}
        />
        <span
          className={cn(SLOT_LABEL, active ? "text-foreground" : "text-muted-foreground")}
        >
          {t("profile")}
        </span>
      </Link>
    );
  }

  /* The slot is rendered whether or not Clerk has answered yet. `Show`
     resolves on the client, so a slot that only exists once it has would
     leave four tabs stretched across the whole bar for a frame and then
     snap them to four fifths of it — under a thumb that is already moving. */
  return (
    <div className="relative flex min-w-0 flex-1">
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button type="button" className={SLOT_FILL}>
            <CircleUser
              className="h-5 w-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className={cn(SLOT_LABEL, "text-muted-foreground")}>
              {t("sign_in")}
            </span>
          </button>
        </SignInButton>
      </Show>

      <Show when="signed-in">
        {/* A div, not a button: Clerk renders its own trigger inside, and a
            button around a button is invalid and swallows the tap on iOS. */}
        <div className={SLOT_FILL}>
          <span className="flex h-5 w-5 shrink-0 items-center justify-center">
            <AccountMenu avatarClassName="h-5 w-5" />
          </span>
          <span className={cn(SLOT_LABEL, "text-muted-foreground")}>
            {t("profile")}
          </span>
        </div>
      </Show>
    </div>
  );
}
