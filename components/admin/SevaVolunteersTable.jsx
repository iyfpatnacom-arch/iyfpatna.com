"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/site/Panel";
import { buildCsv, csvTime, downloadCsv } from "@/lib/admin/csv";
import { SEVA_AREAS, SEVA_AVAILABILITY } from "@/lib/seva/fields";

/**
 * The Talent Hunt roster.
 *
 * Built around the question a coordinator actually arrives with — "who can do
 * X, and how much time do they have" — so the seva filter comes before the
 * search box and the tally across the top is counts per talent, not a total.
 * The tally reflects the current filters, so narrowing to "weekends" reshapes
 * it: that is the comparison worth having on screen.
 *
 * Filtering is in the browser over every row the page loaded. A volunteer list
 * is hundreds of rows; a query per keystroke would be slower and more code.
 */
export function SevaVolunteersTable({ rows }) {
  const t = useTranslations("admin");
  const tSeva = useTranslations("seva");
  const locale = useLocale();

  const [query, setQuery] = useState("");
  const [area, setArea] = useState("all");
  const [availability, setAvailability] = useState("all");
  const deferred = useDeferredValue(query);

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
    [locale],
  );

  const filtered = useMemo(() => {
    const needle = deferred.trim().toLowerCase();
    return rows.filter((row) => {
      /* "any" means they said yes to everything, so they belong in the result
         for whichever seva is being staffed — that is the whole point of the
         chip, and leaving them out would hide the most willing people. */
      if (area !== "all" && !row.areas.includes(area) && !row.areas.includes("any")) {
        return false;
      }
      if (availability !== "all" && row.availability !== availability) return false;
      if (!needle) return true;
      return [row.name, row.phone, row.email, row.profession, row.address]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(needle));
    });
  }, [rows, deferred, area, availability]);

  /* Counts per talent over the filtered set, biggest first, blanks dropped. */
  const tally = useMemo(() => {
    const counts = new Map();
    for (const row of filtered) {
      for (const id of row.areas) counts.set(id, (counts.get(id) || 0) + 1);
    }
    return SEVA_AREAS.map((id) => ({ id, count: counts.get(id) || 0 }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  /* What the roster is really worth: hours a week, from those who gave one. */
  const totalHours = useMemo(
    () => filtered.reduce((sum, row) => sum + (row.hoursPerWeek || 0), 0),
    [filtered],
  );

  function exportCsv() {
    const header = [
      "Name",
      "Phone",
      "Email",
      "Age",
      "Gender",
      "Profession",
      "Address",
      "Days/week",
      "Hours/week",
      "Availability",
      "Sevas",
      "Note",
      "Joined (IST)",
    ];
    const body = filtered.map((row) => [
      row.name,
      row.phone,
      row.email,
      row.age,
      row.gender,
      row.profession,
      row.address,
      row.daysPerWeek,
      row.hoursPerWeek,
      row.availability,
      /* Slugs, not labels: this file is sorted and filtered in a spreadsheet,
         and the slugs are stable while the labels are translated. */
      row.areas.join(" | "),
      row.note,
      csvTime(row.createdAt),
    ]);
    downloadCsv(buildCsv(header, body), `iyf-seva-volunteers-${Date.now()}.csv`);
  }

  if (rows.length === 0) {
    return (
      <Panel className="mt-8 p-8 text-center text-muted-foreground">{t("sv_empty")}</Panel>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={area}
          onChange={(event) => setArea(event.target.value)}
          aria-label={t("sv_filter_area")}
          className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm"
        >
          <option value="all">{t("sv_all_areas")}</option>
          {SEVA_AREAS.map((id) => (
            <option key={id} value={id}>
              {tSeva(`area_${id}`)}
            </option>
          ))}
        </select>

        <select
          value={availability}
          onChange={(event) => setAvailability(event.target.value)}
          aria-label={t("sv_filter_availability")}
          className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm"
        >
          <option value="all">{t("sv_all_availability")}</option>
          {SEVA_AVAILABILITY.map((id) => (
            <option key={id} value={id}>
              {tSeva(`avail_${id}`)}
            </option>
          ))}
        </select>

        <div className="relative min-w-56 flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("sv_search_placeholder")}
            aria-label={t("reg_search")}
            className="ps-9"
          />
        </div>

        <Button variant="outline" onClick={exportCsv} className="gap-2">
          <Download className="size-4" aria-hidden="true" />
          {t("reg_export", { count: filtered.length })}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("reg_showing", { shown: filtered.length, total: rows.length })} ·{" "}
        {t("sv_total_hours", { hours: totalHours })}
      </p>

      {tally.length > 0 && (
        <Panel className="flex flex-wrap gap-2 p-4">
          {tally.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setArea(area === entry.id ? "all" : entry.id)}
              aria-pressed={area === entry.id}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                area === entry.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {tSeva(`area_${entry.id}`)}
              <span className="ms-1.5 tabular-nums opacity-70">{entry.count}</span>
            </button>
          ))}
        </Panel>
      )}

      {filtered.length === 0 ? (
        <Panel className="p-8 text-center text-muted-foreground">{t("sv_no_match")}</Panel>
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-start text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_name")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_phone")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("sv_col_who")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("sv_col_address")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("sv_col_time")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("sv_col_areas")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_registered")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0 align-top">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {row.name}
                    {row.email && (
                      <span className="block break-all text-xs font-normal text-muted-foreground">
                        {row.email}
                      </span>
                    )}
                    {row.note && (
                      <span className="block max-w-56 text-xs font-normal text-muted-foreground">
                        {row.note}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                    <a href={`tel:${row.phone}`} className="hover:underline">
                      {row.phone}
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block whitespace-nowrap">
                      {row.gender ? tSeva(`gender_${row.gender}`) : "—"}
                      {row.age ? `, ${row.age}` : ""}
                    </span>
                    {row.profession && (
                      <span className="block text-xs text-muted-foreground">
                        {row.profession}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{row.address || "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="block tabular-nums">
                      {t("sv_time_cell", {
                        days: row.daysPerWeek ?? 0,
                        hours: row.hoursPerWeek ?? 0,
                      })}
                    </span>
                    {row.availability && (
                      <span className="block text-xs text-muted-foreground">
                        {tSeva(`avail_${row.availability}`)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex max-w-80 flex-wrap gap-1">
                      {row.areas.map((id) => (
                        <span
                          key={id}
                          className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                        >
                          {tSeva(`area_${id}`)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {row.createdAt ? dateFormat.format(new Date(row.createdAt)) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
