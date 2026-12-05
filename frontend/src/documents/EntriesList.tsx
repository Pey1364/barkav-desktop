// FD-30: Data-entry list (like the desktop table) and the registered list; same rows, different statuses.
import { useState } from "react";
import { ProjectPicker } from "../projects/ProjectPicker";
import type { Project } from "../projects/projects";
import { loadEntries, openEntries, parseEntries, type DesktopRow, type EntryStatus } from "../sync/entries";
import { colorOf, STATUS_LABEL, type EntryRow } from "../data/localRows";
import { toAsciiDigits, toFa } from "../lib/digits";
import { formatAmount } from "../lib/format";
import { allSelected, toggleAll, toggleId } from "../lib/selection";
import { hint } from "../ui/hint";

type Filter = EntryStatus | "all";
const REGISTERED_FILTERS: [Filter, string][] = [["all", "همه"], ["approved", "تأییدشده"], ["rejected", "ردشده"], ["hidden", "پنهان‌شده"]];

export type SortOrder = "date" | "created" | "row" | "amountDesc" | "amountAsc";
const SORT_OPTIONS: [SortOrder, string][] = [["date", "بر اساس تاریخ تراکنش"], ["created", "تاریخ ثبت"], ["row", "شمارهٔ ردیف"], ["amountDesc", "هزینه از زیاد به کم"], ["amountAsc", "هزینه از کم به زیاد"]];
export function sortEntries(rows: EntryRow[], order: SortOrder): EntryRow[] {
  const digits = (v: string) => toAsciiDigits(v).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/\D/g, "").replace(/^0+/, "") || "0";
  return [...rows].sort((a, b) => {
    let n = 0;
    if (order === "date") n = toAsciiDigits(a.date).replace(/\D/g, "").localeCompare(toAsciiDigits(b.date).replace(/\D/g, ""));
    if (order === "created") {
      const x = Date.parse(a.received_at || a.created_at || ""), y = Date.parse(b.received_at || b.created_at || "");
      if (Number.isFinite(x) && Number.isFinite(y)) n = x - y;
      else if (Number.isFinite(x) !== Number.isFinite(y)) n = Number.isFinite(x) ? -1 : 1;
    }
    if (order === "amountAsc" || order === "amountDesc") {
      if (!a.amount.trim() || !b.amount.trim()) n = !a.amount.trim() ? (!b.amount.trim() ? 0 : 1) : -1;
      else { const x = digits(a.amount), y = digits(b.amount); n = x.length - y.length || x.localeCompare(y); if (order === "amountDesc") n = -n; }
    }
    return n || a.row_number - b.row_number;
  });
}

// Very long amounts stay exact: only numbers a double can hold are grouped.
function amountText(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length > 15 ? toFa(digits) : formatAmount(digits);
}

interface Props {
  mode: "data" | "registered";
  passphrase: string | null;
  project: Project | null;
  onProject: (project: Project | null) => void;
  rows: EntryRow[];
  loadedAt?: string;
  busy: boolean;
  onLoaded: (projectId: string, rows: DesktopRow[]) => void;
  onWizard: (row: EntryRow) => void;
  onEdit: (row: EntryRow) => void;
  onToReview: (rows: EntryRow[]) => void;
}

export function EntriesList({ mode, passphrase, project, onProject, rows, loadedAt, busy, onLoaded, onWizard, onEdit, onToReview }: Props) {
  const registered = mode === "registered";
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortOrder>((() => { try { const saved = localStorage.getItem(`barkav-entry-sort-${mode}`); return SORT_OPTIONS.some(([key]) => key === saved) ? saved as SortOrder : "row"; } catch { return "row"; } })());
  const [dialog, setDialog] = useState(false);
  const [source, setSource] = useState<"drive" | "file">("drive");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const base = rows.filter(row => registered ? row.status !== "review" : row.status === "review");
  const shown = sortEntries(base.filter(row => !registered || filter === "all" || row.status === filter), sort);
  const ids = shown.map(row => row.id);
  const picked = shown.filter(row => selected.includes(row.id));
  const one = picked.length === 1 ? picked[0] : undefined;

  function loaded(feed: DesktopRow[]) {
    if (!project) return;
    onLoaded(project.id, feed); setError("");
  }
  async function fromDrive() {
    if (!project || !passphrase) { setError("پروژه و عبارت عبور را انتخاب کنید."); return; }
    try { loaded((await loadEntries(project.id, passphrase)).rows); }
    catch { setError("بارگذاری تراکنش‌ها انجام نشد. اتصال و عبارت عبور را بررسی کنید."); }
  }
  async function fromFile(file?: File) {
    if (!file || !project) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
      const feed = data && typeof data === "object" && "v" in data
        ? await openEntries(bytes, passphrase ?? "", project.id) : parseEntries(data, project.id);
      loaded(feed.rows);
    } catch { setError("فایل تراکنش‌های این پروژه معتبر نیست یا باز نشد."); }
  }
  function tap(event: { target: EventTarget | null }, id: string) {
    if (event.target instanceof Element && event.target.closest("button, input, a, label")) return;
    setSelected(current => toggleId(current, id));
  }

  return <section className="doc-list entries" dir="rtl">
    <ProjectPicker passphrase={passphrase} value={project} onChange={onProject} />
    {!registered && <div className="actions">
      <button className="btn-primary" type="button" {...hint("افزودن تراکنش‌ها از فضای ابری یا فایل گوشی")} disabled={busy} onClick={() => setDialog(true)}>بارگذاری تراکنش‌ها</button>
      <input id="entries-file" hidden type="file" accept=".json,application/json" onChange={event => { void fromFile(event.target.files?.[0]); event.target.value = ""; }} />
    </div>}
    {!registered && dialog && <div className="sheet-backdrop centered" role="dialog" aria-modal="true" aria-label="افزودن تراکنش‌ها"><div className="dialog glass" dir="rtl">
      <h3>افزودن تراکنش‌ها</h3><label htmlFor="entries-source">مبدأ</label><select id="entries-source" className="select" value={source} onChange={event => setSource(event.target.value as "drive" | "file")}><option value="drive">فضای ابری</option><option value="file">فایل گوشی</option></select>
      <div className="actions"><button type="button" className="btn-primary" {...hint("افزودن تراکنش‌ها از مبدأ انتخاب‌شده")} onClick={() => { setDialog(false); if (source === "drive") void fromDrive(); else document.getElementById("entries-file")?.click(); }}>افزودن</button><button type="button" className="btn-ghost" {...hint("بستن پنجرهٔ افزودن تراکنش‌ها")} onClick={() => setDialog(false)}>انصراف</button></div>
    </div></div>}
    {!registered && <small>{loadedAt ? `آخرین بارگذاری: ${loadedAt}` : "هنوز فهرست دسکتاپ بارگذاری نشده است."}</small>}
    {error && <p role="alert">{error}</p>}
    {registered && <label className="field">دسته‌بندی<select className="select entries-select" aria-label="دسته‌بندی" value={filter} onChange={event => setFilter(event.target.value as Filter)}>{REGISTERED_FILTERS.map(([value, label]) => <option key={value} value={value}>{label} ({toFa(base.filter(row => value === "all" || row.status === value).length)})</option>)}</select></label>}
    <label className="field">ترتیب نمایش<select className="select entries-select" aria-label="ترتیب نمایش" value={sort} onChange={event => { const next = event.target.value as SortOrder; setSort(next); try { localStorage.setItem(`barkav-entry-sort-${mode}`, next); } catch { /* Storage may be unavailable. */ } }}>{SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="select-all" {...hint("تیک زدن یا برداشتن تیک همهٔ ردیف‌های نمایش‌داده‌شده")}><input type="checkbox" aria-label="انتخاب همه" checked={allSelected(selected, ids)} onChange={() => setSelected(current => toggleAll(current, ids))} /> انتخاب همه</label>
    {picked.length > 0 && <div className="actions entry-actions" role="toolbar" aria-label="کارهای ردیف انتخاب‌شده">
      {!registered && <button className="btn-primary" type="button" {...hint("باز کردن ویزارد ثبت برای ردیف در دست بررسی انتخاب‌شده")} disabled={busy || !one || one.status !== "review"} onClick={() => one && onWizard(one)}>شروع ویزارد ثبت</button>}
      <button className="btn-ghost" type="button" {...hint("ویرایش ردیف انتخاب‌شده")} disabled={busy || !one || one.origin === "report"} onClick={() => one && onEdit(one)}>ویرایش</button>
      {registered && <button className="btn-ghost" type="button" {...hint("برگرداندن ردیف‌های انتخاب‌شده به فهرست در دست بررسی")} disabled={busy} onClick={() => { onToReview(picked); setSelected([]); }}>افزودن به در دست بررسی</button>}
    </div>}
    {shown.length === 0 && <p className="empty">{registered ? "هنوز ردیف ثبت‌شده‌ای نیست." : "ردیفی در این بخش نیست."}</p>}
    <ul className="list">{shown.map(row => (
      <li className={`glass item entry-row${selected.includes(row.id) ? " picked" : ""}`} key={row.id} style={{ borderInlineStart: `6px solid ${colorOf(row)}` }} onClick={event => tap(event, row.id)}>
        <input type="checkbox" aria-label={`انتخاب ردیف ${toFa(row.row_number)}`} checked={selected.includes(row.id)} onChange={() => setSelected(current => toggleId(current, row.id))} />
        <div className="item-body">
          <strong>{toFa(row.row_number)} · {toFa(row.date)} · {row.tx_type}{row.sub_type ? ` · ${row.sub_type}` : ""}</strong>
          <small>{row.amount ? `${amountText(row.amount)} ریال · ` : ""}<span className="status-tag"><i className="swatch" style={{ background: colorOf(row) }} />{STATUS_LABEL[row.status]}</span></small>
          {row.description && <small>{row.description}</small>}
        </div>
      </li>))}
    </ul>
  </section>;
}
