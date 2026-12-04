// FD-24: project review list and editable decision flow.
import { useRef, useState } from "react";
import { ProjectPicker } from "../projects/ProjectPicker";
import type { Project } from "../projects/projects";
import { ShareConfirm } from "../share/ShareConfirm";
import { loadPending, sendReviewDecision, type PendingItem } from "../sync/review";
import { toFa } from "../lib/digits";
import type { Entry } from "../sync/service";

const statusLabels: Record<string, string> = { pending: "در دست بررسی", under_review: "در دست بررسی", approved: "تأیید شد", rejected: "رد شد" };

export function ReviewScreen({passphrase}: {passphrase: string | null}) {
 const [project, setProject] = useState<Project | null>(null);
 const [items, setItems] = useState<PendingItem[]>([]);
 const [selected, setSelected] = useState<PendingItem | null>(null);
 const [message, setMessage] = useState("پروژه را انتخاب کنید.");
 const [busy, setBusy] = useState(false);
 const request = useRef(0);
 async function refresh(p: Project) {
   const current = ++request.current;
   setBusy(true); setItems([]);
   try { if (!passphrase) throw new Error(); const result = await loadPending(p.id, passphrase); if (current === request.current) { setItems(result); setMessage(result.length ? "" : "موردی در دست بررسی نیست."); } }
   catch { if (current === request.current) setMessage("فهرست در دسترس نیست. اتصال و عبارت عبور را بررسی کنید."); }
   finally { if (current === request.current) setBusy(false); }
 }
 async function decide(entry: Entry, decision: "approve" | "reject") {
   if (!project || !selected || !passphrase) return; setMessage(""); setBusy(true);
   try { await sendReviewDecision(project.id, passphrase, selected.id, decision, entry); setItems(current => current.filter(i => i.id !== selected.id)); setSelected(null); setMessage("تصمیم ارسال شد."); }
   catch { setMessage("ارسال تصمیم انجام نشد. اتصال را بررسی کنید و دوباره تلاش کنید."); }
   finally { setBusy(false); }
 }
 return <section dir="rtl"><h3 className="section-title">در دست بررسی</h3><ProjectPicker passphrase={passphrase} value={project} onChange={p => {++request.current; setProject(p); setSelected(null); setItems([]); setMessage(""); if (p) void refresh(p); else { setBusy(false); setMessage("پروژه را انتخاب کنید."); }}} />{project && <button className="btn-ghost" title="دریافت دوبارهٔ موارد پروژه" aria-description="دریافت دوبارهٔ موارد پروژه" disabled={busy} onClick={() => void refresh(project)}>به‌روزرسانی</button>}{busy && <p>در حال دریافت…</p>}{message && <p className="empty" role="status">{message}</p>}<ul className="list">{items.map(item => <li className="glass item" key={item.id}><button className="btn-ghost" title="باز کردن ویزارد ثبت و تصمیم" aria-description="باز کردن ویزارد ثبت و تصمیم" onClick={() => { setMessage(""); setSelected(item); }}><strong>{item.tx_type}</strong><p>{toFa(item.date)} · {statusLabels[item.status] ?? "نامشخص"}</p>{item.amount !== undefined && <p>مبلغ: {toFa(String(item.amount))}</p>}<p>{item.phase_name} {item.subphase_name}</p><p>{item.text}</p><span>ویزارد ثبت</span><small>برای بررسی و تصمیم، این مورد را باز کنید.</small></button></li>)}</ul>{selected && project && <ShareConfirm draft={{id: selected.id, mode: "quick", caption: selected.text, photos: [], entry: {wizard_fields: selected.wizard_fields, date: selected.date, tx_type: selected.tx_type, amount: selected.amount === undefined ? undefined : String(selected.amount), sub_type: selected.sub_type, receipt_text: selected.text, phase_id: selected.phase_id, phase_name: selected.phase_name, subphase_id: selected.subphase_id, subphase_name: selected.subphase_name}}} reviewProject={project} error={message} passphrase={passphrase} busy={busy} onCancel={() => setSelected(null)} onSend={() => {}} onDecision={decide} />}</section>;
}
