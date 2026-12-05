// FD-32: Turns phone documents and daily reports into data-entry rows, next to the desktop feed rows.
import type { FieldItem } from "./sample";
import type { DailyReport } from "../capture/DailyReportSheet";
import { jalaliOf, formatJalali } from "../lib/jalali";
import { toAsciiDigits } from "../lib/digits";
import { plainAmount } from "../lib/format";
import type { DesktopRow, EntryStatus } from "../sync/entries";

/** A data-entry row. `origin` tells where it came from: the desktop feed, a phone document or a daily report. */
export interface EntryRow extends DesktopRow { origin: "feed" | "item" | "report"; itemId?: string; projectId?: string }

export const STATUS_LABEL: Record<EntryStatus, string> = { approved: "تأییدشده", review: "در دست بررسی", rejected: "ردشده", hidden: "پنهان‌شده" };
// Fallback colours when a row has no desktop colour; the desktop tones are green, amber, red and blue.
export const STATUS_COLOR: Record<EntryStatus, string> = { approved: "#2e7d32", review: "#b26a00", rejected: "#c62828", hidden: "#1565c0" };

export function colorOf(row: Pick<DesktopRow, "status" | "status_color">): string {
  return /^#[0-9a-f]{6}$/i.test(row.status_color) ? row.status_color : STATUS_COLOR[row.status];
}

export function statusOfItem(item: FieldItem): EntryStatus {
  if (item.status !== "decided") return "review";
  return item.decision === "reject" ? "rejected" : "approved";
}

export function itemToRow(item: FieldItem): EntryRow {
  const status = statusOfItem(item);
  const entry = item.entry;
  const amount = plainAmount(toAsciiDigits(entry?.amount ?? item.review?.amount ?? ""));
  const date = entry?.date ?? (item.review?.eventDate ? toAsciiDigits(item.review.eventDate) : formatJalali(jalaliOf(new Date(item.receivedAt))));
  return {
    id: `item:${item.id}`, row_number: 0, status, status_color: STATUS_COLOR[status], date,
    tx_type: entry?.tx_type ?? item.review?.method ?? "سند", sub_type: entry?.sub_type ?? "", amount,
    description: entry?.receipt_text ?? item.caption, phase: entry?.phase_name ?? item.review?.phase ?? "",
    subphase: entry?.subphase_name ?? "", party: "", source: "field", fields: entry?.wizard_fields ?? {},
    received_at: item.receivedAt, origin: "item", itemId: item.id, projectId: item.projectId,
  };
}

export function reportToRow(report: DailyReport): EntryRow {
  return {
    id: `report:${report.id}`, row_number: 0, status: "review", status_color: STATUS_COLOR.review,
    date: toAsciiDigits(report.reportDate), tx_type: "یادداشت", sub_type: "گزارش روزانه", amount: "",
    description: report.body, phase: report.phase, subphase: "", party: "", source: "field",
    fields: { "وضعیت آب‌وهوا": report.weather, ...(report.temperature ? { دما: report.temperature } : {}) },
    origin: "report",
  };
}

/** Rows of one project: desktop feed rows first, then phone rows (those without a project show everywhere). */
export function rowsForProject(feed: DesktopRow[], items: FieldItem[], reports: DailyReport[], projectId: string | undefined): EntryRow[] {
  const fromFeed: EntryRow[] = feed.map(row => ({ ...row, origin: "feed" as const, projectId }));
  const local = [...items.map(itemToRow), ...reports.map(reportToRow)].filter(row => !row.projectId || row.projectId === projectId);
  let next = fromFeed.reduce((max, row) => Math.max(max, row.row_number), 0);
  return [...fromFeed, ...local.map(row => ({ ...row, row_number: ++next }))];
}

/** A phone document made from a row, so the wizard and the edit flow can open it. */
export function rowToItem(row: EntryRow, projectName?: string): FieldItem {
  return {
    id: row.itemId ?? row.id, caption: row.description, receivedAt: new Date().toISOString(), mode: "detailed",
    status: row.status === "review" ? "review" : "decided", photos: 0,
    decision: row.status === "rejected" ? "reject" : row.status === "approved" ? "approve" : undefined,
    projectId: row.projectId, projectName,
    entry: { tx_type: row.tx_type, sub_type: row.sub_type || undefined, date: row.date || undefined, amount: row.amount || undefined, phase_name: row.phase || undefined, subphase_name: row.subphase || undefined, receipt_text: row.description, ...(Object.keys(row.fields).length ? { wizard_fields: row.fields } : {}) },
  };
}
