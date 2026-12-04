// FD-30: Data-entry list (like the desktop table) and the registered list; same rows, different statuses.
import { useState } from "react";
import { ProjectPicker } from "../projects/ProjectPicker";
import type { Project } from "../projects/projects";
import { loadEntries, openEntries, parseEntries, type DesktopRow, type EntryStatus } from "../sync/entries";
import { colorOf, STATUS_LABEL, type EntryRow } from "../data/localRows";
import { toFa } from "../lib/digits";
import { formatAmount } from "../lib/format";
import { allSelected, toggleAll, toggleId } from "../lib/selection";
import { hint } from "../ui/hint";

type Filter = EntryStatus | "all";
const DATA_FILTERS: [Filter, string][] = [["all", "همه"], ["approved", "تأییدشده"], ["review", "در دست بررسی"], ["rejected", "ردشده"], ["hidden", "پنهان‌شده"]];
const REGISTERED_FILTERS: [Filter, string][] = [["all", "همه"], ["approved", "تأییدشده"], ["rejected", "ردشده"], ["hidden", "پنهان‌شده"]];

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
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const base = rows.filter(row => registered ? row.status !== "review" : true);
  const shown = base.filter(row => filter === "all" || row.status === filter);
  const ids = shown.map(row => row.id);
  const picked = shown.filter(row => selected.includes(row.id));
  const one = picked.length === 1 ? picked[0] : undefined;
  const filters = registered ? REGISTERED_FILTERS : DATA_FILTERS;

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
      <button className="btn-primary" type="button" {...hint("دریافت فهرست تراکنش‌های پروژه از Drive")} disabled={busy} onClick={() => void fromDrive()}>بارگذاری تراکنش‌ها</button>
      <label className="btn-ghost file-pick" {...hint("انتخاب فایل تراکنش‌ها از حافظهٔ گوشی")}>انتخاب فایل JSON<input type="file" accept=".json,application/json" onChange={event => { void fromFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
    </div>}
    {!registered && <small>{loadedAt ? `آخرین بارگذاری: ${loadedAt}` : "هنوز فهرست دسکتاپ بارگذاری نشده است."}</small>}
    {error && <p role="alert">{error}</p>}
    <div className="chips" role="radiogroup" aria-label="فیلتر وضعیت">
      {filters.map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={filter === value} className={`chip${filter === value ? " on" : ""}`} {...hint(`نمایش ردیف‌های ${label}`)} onClick={() => setFilter(value)}>{label} {toFa(base.filter(row => value === "all" || row.status === value).length)}</button>)}
    </div>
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
