"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion, MotionConfig } from "framer-motion";
import { ArrowRight, CalendarClock, Clock, GraduationCap, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaTile } from "@/components/media/MediaTile";
import { mediaFor } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { JoinModal } from "./JoinModal";
import { CourseRegisterDialog } from "./CourseRegisterDialog";

/**
 * The Programs and Courses card grid.
 *
 * One component serves both because they differ only in which secondary line
 * they carry — a schedule and a place for a program, a duration for a course.
 *
 * What sits at the top of each card is decided entirely by `mediaFor()`, so a
 * clip can be given to a single program later without touching this file.
 */
export function ProgramsList({
  items,
  itemType,
  clerkConfigured,
  registrationsOpen,
}) {
  const t = useTranslations(itemType === "course" ? "courses" : "programs");
  const locale = useLocale();
  const [joinItem, setJoinItem] = useState(null);
  /* Courses register through one form that takes several at once, so the
     selection lives here: a card's button opens it with that course ticked,
     the button above the grid opens it with nothing ticked. */
  const isCourse = itemType === "course";
  const [formOpen, setFormOpen] = useState(false);
  const [picked, setPicked] = useState([]);

  function openForm(id) {
    setPicked(id ? [id] : []);
    setFormOpen(true);
  }

  if (items.length === 0) {
    return (
      <p className="mt-12 text-center text-muted-foreground">{t("empty")}</p>
    );
  }

  return (
    <>
      {isCourse && registrationsOpen && (
        <Button
          onClick={() => openForm(null)}
          className="mt-8 h-12 w-full gap-2 rounded-full text-base font-semibold sm:w-auto sm:px-8"
          animatedBorder
        >
          <GraduationCap className="size-4" aria-hidden="true" />
          {t("register_cta")}
        </Button>
      )}

      <MotionConfig reducedMotion="user">
      <ul className="mt-10 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {items.map((item, index) => {
          const media = mediaFor(item, itemType);
          const title = item.title?.[locale];
          const when = isCourse ? item.duration?.[locale] : item.schedule?.[locale];
          const WhenIcon = isCourse ? Clock : CalendarClock;
          const open = () => (isCourse ? openForm(item._id) : setJoinItem(item));

          return (
            /* The whole card is the tap target — the button inside has no
               handler of its own, its click (mouse or keyboard) bubbles here. */
            <motion.li
              key={item._id}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: (index % 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
              whileTap={registrationsOpen ? { scale: 0.98 } : undefined}
              onClick={registrationsOpen ? open : undefined}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10",
                registrationsOpen && "cursor-pointer"
              )}
            >
              {/* Courses: text over the media, after 21st.dev "Shop by
                  Category Grid". `min-h` rather than a fixed aspect so a long
                  description grows the card instead of being clipped. */}
              {isCourse ? (
                <div className="relative flex min-h-[26rem] flex-1 flex-col justify-end overflow-hidden bg-muted">
                  {media && (
                    <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105">
                      <MediaTile media={media} alt={title} className="absolute inset-0 size-full object-cover" />
                    </div>
                  )}
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/5" />

                  <div className="relative flex flex-col gap-2 p-5 sm:p-6">
                    {when && (
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur">
                        <WhenIcon className="size-3.5" aria-hidden="true" />
                        {when}
                      </span>
                    )}
                    <h3 className="text-xl font-semibold leading-snug tracking-tight text-white sm:text-2xl">
                      {title}
                    </h3>
                    <p className="text-sm leading-relaxed text-white/80">{item.description?.[locale]}</p>
                    {/* No handler: the click bubbles to the card. */}
                    <Button
                      type="button"
                      disabled={!registrationsOpen}
                      className="mt-3 h-11 w-full gap-2 rounded-full text-[15px] font-semibold"
                    >
                      {registrationsOpen ? t("join_button") : t("closed_button")}
                      {registrationsOpen && (
                        <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>
              ) : (
              <>
              {media && (
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105">
                    <MediaTile
                      media={media}
                      alt={title}
                      className="absolute inset-0 size-full object-cover"
                    />
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent"
                  />
                  {when && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">
                      <WhenIcon className="size-3.5 text-primary" aria-hidden="true" />
                      {when}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="text-lg font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary">
                  {title}
                </h3>
                <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                  {item.description?.[locale]}
                </p>

                {!media && when && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-primary">
                    <WhenIcon className="size-3.5" aria-hidden="true" />
                    {when}
                  </p>
                )}

                {itemType === "program" && item.location?.[locale] && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 opacity-70" aria-hidden="true" />
                    {item.location[locale]}
                  </p>
                )}

                {/* Courses all register through one free form, Discover
                    Yourself included — its paid landing page is still at
                    /courses/discover-yourself for anyone sent there directly.
                    Programs keep the one-item join dialog. */}
                <Button
                  type="button"
                  disabled={!registrationsOpen}
                  className="relative mt-4 h-11 w-full gap-2 overflow-hidden rounded-full text-[15px] font-semibold"
                >
                  {registrationsOpen && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                      initial={{ x: "-120%" }}
                      animate={{ x: "420%" }}
                      transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2.6 + index * 0.4, ease: "easeInOut" }}
                    />
                  )}
                  {registrationsOpen ? t("join_button") : t("closed_button")}
                  {registrationsOpen && (
                    <ArrowRight
                      className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              </div>
              </>
              )}
            </motion.li>
          );
        })}
      </ul>
      </MotionConfig>

      {isCourse ? (
      <CourseRegisterDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        items={items}
        picked={picked}
        onToggle={(id) =>
          setPicked((current) =>
            current.includes(id)
              ? current.filter((value) => value !== id)
              : [...current, id]
          )
        }
        clerkConfigured={clerkConfigured}
      />
      ) : (
      <JoinModal
        open={!!joinItem}
        onOpenChange={(v) => !v && setJoinItem(null)}
        item={joinItem}
        itemType={itemType}
        clerkConfigured={clerkConfigured}
      />
      )}
    </>
  );
}
