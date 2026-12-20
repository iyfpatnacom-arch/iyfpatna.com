"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/site/Panel";

/**
 * The free-course register — everyone who filled in the form on /courses.
 *
 * The paid dashboard's shape without its machinery: no payment state, no
 * attendance, no scanner, because none of that exists for a course somebody
 * joins for nothing. What is left is the thing that was actually asked for —
 * the contact details, which course, and a CSV of exactly what is on screen.
 *
 * Every row is loaded by the page and filtered here, so search answers on each
 * keystroke. A course register is hundreds of rows, not millions.
 */

function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text = String(value);
  /* A cell starting with = + - @ is a formula to Excel and Sheets, and these
     are free-text names and notes. */
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvTime(value) {
  if (!value) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(value))
      .map((part) => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

function downloadCsv(content, filename) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The BOM keeps Excel from reading the Hindi titles as mojibake. */
function buildCsv(rows) {
  const header = [
    "Name",
    "Phone",
    "Email",
    "Gender",
    "Marital status",
    "Mayapur camp",
    "Course",
    "Note",
    "Registered (IST)",
  ];
  const lines = rows.map((row) =>
    [
      row.name,
      row.phone,
      row.email,
      row.gender,
      row.maritalStatus,
      row.mayapurCamp,
      row.course,
      row.note,
      csvTime(row.createdAt),
    ]
      .map(csvCell)
      .join(",")
  );
  return `﻿${[header.map(csvCell).join(","), ...lines].join("\r\n")}`;
}

export function CourseRegistrationsTable({ rows, courses }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("all");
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
    [locale]
  );

  const filtered = useMemo(() => {
    const needle = deferred.trim().toLowerCase();
    return rows.filter((row) => {
      if (course !== "all" && row.course !== course) return false;
      if (!needle) return true;
      return [row.name, row.phone, row.email, row.course]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(needle));
    });
  }, [rows, deferred, course]);

  /* Rows are per course, so a person who ticked three courses is three rows.
     The headline number the temple asks for is people, not rows. */
  const people = useMemo(
    () => new Set(filtered.map((row) => row.phone || row.email)).size,
    [filtered]
  );

  if (rows.length === 0) {
    return (
      <Panel className="mt-8 p-8 text-center text-muted-foreground">{t("reg_empty")}</Panel>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("creg_search_placeholder")}
            aria-label={t("reg_search")}
            className="ps-9"
          />
        </div>

        <select
          value={course}
          onChange={(event) => setCourse(event.target.value)}
          aria-label={t("creg_filter_course")}
          className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm"
        >
          <option value="all">{t("reg_all")}</option>
          {courses.map((title) => (
            <option key={title} value={title}>
              {title}
            </option>
          ))}
        </select>

        <Button
          variant="outline"
          onClick={() =>
            downloadCsv(buildCsv(filtered), `iyf-course-registrations-${Date.now()}.csv`)
          }
          className="gap-2"
        >
          <Download className="size-4" aria-hidden="true" />
          {t("reg_export", { count: filtered.length })}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("reg_showing", { shown: filtered.length, total: rows.length })} ·{" "}
        {t("creg_people", { count: people })}
      </p>

      {filtered.length === 0 ? (
        <Panel className="p-8 text-center text-muted-foreground">{t("reg_no_match")}</Panel>
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-start text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_name")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_phone")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_email")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("gita_d_gender")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("creg_col_marital")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("creg_col_mayapur")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("creg_col_course")}</th>
                <th className="px-4 py-3 text-start font-semibold">{t("reg_col_registered")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {row.name}
                    {row.note && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {row.note}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <a href={`tel:${row.phone}`} className="hover:underline">
                      {row.phone}
                    </a>
                  </td>
                  <td className="px-4 py-3 break-all text-muted-foreground">{row.email}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.gender ? t(`gita_gender_${row.gender}`) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.maritalStatus ? t(`creg_marital_${row.maritalStatus}`) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.mayapurCamp ? t(row.mayapurCamp === "yes" ? "reg_yes" : "reg_no") : "—"}
                  </td>
                  <td className="px-4 py-3">{row.course}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {dateFormat.format(new Date(row.createdAt))}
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
