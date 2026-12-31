/**
 * CSV for the admin registers.
 *
 * The same three helpers had been copied into every dashboard here; this is
 * the one copy new screens import. The existing five are left alone on
 * purpose — rewriting working tables is a separate change from adding one.
 */

/** Quote a cell, and defuse anything a spreadsheet would run as a formula. */
export function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text = String(value);
  /* A cell starting with = + - @ is a formula to Excel and Sheets, and these
     are free-text names, addresses and notes. */
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** An ISO timestamp as `YYYY-MM-DD HH:MM` in IST, which is where the temple is. */
export function csvTime(value) {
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
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/** Header plus rows, with the BOM Excel needs to read the Hindi as Hindi. */
export function buildCsv(header, rows) {
  const lines = rows.map((cells) => cells.map(csvCell).join(","));
  return `\ufeff${[header.map(csvCell).join(","), ...lines].join("\r\n")}`;
}

export function downloadCsv(content, filename) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
