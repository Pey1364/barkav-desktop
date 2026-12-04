import { ReviewScreen } from "./review/ReviewScreen";
import { ShareConfirm } from "./share/ShareConfirm";
import { useShare } from "./share/useShare";
import type { DocumentDraft, Entry } from "./sync/service";
import type { Project } from "./projects/projects";
import { useCallback, useEffect, useState } from "react";
import { DailyReportSheet, type DailyReport } from "./capture/DailyReportSheet";
import { DocumentsList } from "./documents/DocumentsList";
import type { FieldItem } from "./data/sample";
import { accessToken, preloadGoogle } from "./drive/gis";
import { CameraIcon, GearIcon, ReceiptIcon, ReportIcon } from "./icons";
import { withTimeout } from "./lib/async";
import { toFa } from "./lib/digits";
import { persianLongDate } from "./lib/persianDate";
import { clearPassphrase, loadPassphrase, savePassphrase } from "./settings/passphrase";
import { ConfirmAction, ConfirmDialog } from "./ui/Confirm";
import { loadInbox, sendDecision, sendDelete, sendDocument, sendEdit, sendReport } from "./sync/service";
import { queuedDocuments, retryOutbox } from "./queue/outbox";
import { isNativeApp } from "./native/camera";
import { Capacitor, registerPlugin } from "@capacitor/core";

type Tab = "documents" | "review" | "reports" | "settings";

const SIGN_IN_WAIT_MS = 120_000;
const UPLOAD_WAIT_MS = 300_000;
const SIGN_IN_FAILED = "ورود به Google انجام نشد. پنجره‌ی ورود را باز کن و دوباره امتحان کن.";
const UPLOAD_TOO_SLOW = "ارسال زمان‌بر شد. اتصال اینترنت را بررسی کن.";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "خطای ناشناخته";
}

interface Dialog {
  title: string;
  lines: string[];
}

export function App() {
  const [shareNeedsPass, setShareNeedsPass] = useState(true);
  const [shared, setShared] = useState<DocumentDraft | null>(null);
  const onShareError = useCallback((message: string) => setToast(message), []);
  const onShare = useCallback((draft: DocumentDraft) => { setShareNeedsPass(true); setShared(draft); }, []);
  useShare(onShare, onShareError);
  const [tab, setTab] = useState<Tab>("documents");
  const [passphrase, setPassphrase] = useState<string | null>(null);
  const [passphraseDraft, setPassphraseDraft] = useState("");
  const [connected, setConnected] = useState(false);
  const [items, setItems] = useState<FieldItem[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [editTarget, setEditTarget] = useState<FieldItem | null>(null);
  const [wizardTarget, setWizardTarget] = useState<FieldItem | null>(null);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FieldItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // A long press exposes existing button hints on touch screens without activating the button.
  useEffect(() => {
    if (typeof document === "undefined") return;
    let timer: number | undefined;
    let held: Element | null = null;
    const cancel = () => { window.clearTimeout(timer); timer = undefined; };
    const down = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>("button, [role=radio], [role=checkbox]");
      if (!button || button.matches(":disabled, [aria-disabled=true]")) return;
      const hint = button.getAttribute("aria-description") || button.title || button.getAttribute("aria-label") || button.textContent?.trim();
      if (!hint) return;
      cancel(); held = null;
      timer = window.setTimeout(() => { held = button; setToast(hint); }, 650);
    };
    const click = (event: MouseEvent) => {
      if (held && event.target instanceof Node && held.contains(event.target)) { event.preventDefault(); event.stopPropagation(); }
      held = null;
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", cancel);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("pointermove", cancel);
    document.addEventListener("click", click, true);
    return () => { cancel(); document.removeEventListener("pointerdown", down); document.removeEventListener("pointerup", cancel); document.removeEventListener("pointercancel", cancel); document.removeEventListener("pointermove", cancel); document.removeEventListener("click", click, true); };
  }, []);

  // Load Google's script now, so a tap can open the sign-in window at once. Then try a silent sign-in.
  useEffect(() => {
    preloadGoogle();
    void loadPassphrase().then(async pass => {
      setPassphrase(pass);
      if (pass) {
        await refresh(pass);
        await accessToken(false); setConnected(true);
      }
    }).catch(() => undefined);
    void retryOutbox().catch(() => undefined);
    let remove: (() => void) | undefined;
    if (Capacitor.getPlatform() === "android") {
      const app = registerPlugin<{ addListener(event: string, callback: () => void): Promise<{ remove(): Promise<void> }> }>("Passphrase");
      void app.addListener("resume", () => { void retryOutbox(true).catch(() => undefined); }).then(handle => { remove = () => { void handle.remove(); }; }).catch(() => undefined);
    }
    return () => remove?.();
  }, []);

  useEffect(() => {
    const update = () => { void queuedDocuments().then(queue => setItems(current => current.map(item => {
      const entry = queue.find(q => q.name === `${item.id}.json`);
      return { ...item, queueStatus: entry ? (entry.attempts ? "retry" : "waiting") : undefined };
    }))).catch(() => undefined); };
    window.addEventListener("barkav-outbox-change", update);
    update();
    return () => window.removeEventListener("barkav-outbox-change", update);
  }, []);

  async function refresh(pass: string) {
    try {
      const state = await loadInbox(pass);
      setItems(state.items);
      setReports(state.reports);
      if (state.failed > 0) setToast(`${toFa(state.failed)} فایل باز نشد. عبارت عبور را بررسی کن.`);
    } catch (error) {
      setToast(`فهرست خوانده نشد: ${messageOf(error)}`);
    }
  }

  async function signIn() {
    try {
      await withTimeout(accessToken(true), SIGN_IN_WAIT_MS, SIGN_IN_FAILED);
      setConnected(true);
      setToast("به Google وصل شدی.");
      if (passphrase) await refresh(passphrase);
    } catch (error) {
      setToast(messageOf(error));
    }
  }

  function requirePassphrase(): string | null {
    if (passphrase) return passphrase;
    setToast("اول عبارت عبور را در تنظیمات ذخیره کن.");
    setTab("settings");
    return null;
  }

  async function saveTypedPassphrase() {
    const value = passphraseDraft.trim();
    if (!value) return;
    try {
      await savePassphrase(value);
      setPassphrase(value);
      setPassphraseDraft("");
      setDialog({ title: "عبارت عبور ذخیره شد", lines: [isNativeApp() ? "به‌صورت رمزگذاری‌شده روی این گوشی ذخیره شد." : "تا پایان این نشست مرورگر نگهداری می‌شود."] });
      if (connected) void refresh(value);
    } catch (error) {
      setToast(messageOf(error));
    }
  }

  async function forgetPassphrase() {
    try { await clearPassphrase(); } catch { setToast("حذف عبارت عبور انجام نشد."); return; }
    setPassphrase(null);
    setToast("عبارت عبور از این گوشی پاک شد. سندهای Drive پاک نشده‌اند.");
  }

  async function submitEdit(draft: DocumentDraft) {
    const pass = requirePassphrase();
    if (!pass || !draft.entry) { setEditTarget(null); return; }
    const entry = draft.entry;
    setBusy(true);
    try {
      setProgress("ورود به Google…");
      await withTimeout(accessToken(true), SIGN_IN_WAIT_MS, SIGN_IN_FAILED);
      setProgress("رمزنگاری و ارسال…");
      await withTimeout(sendEdit(pass, draft.id, entry.receipt_text, undefined, { entry, projectId: draft.projectId, projectName: draft.projectName }), UPLOAD_WAIT_MS, UPLOAD_TOO_SLOW);
      setItems((current) => current.map((item) => item.id !== draft.id ? item : {
        ...item,
        caption: entry.receipt_text,
        entry,
        projectId: draft.projectId,
        projectName: draft.projectName,
        status: item.status === "decided" ? item.status : "review",
        review: { title: entry.tx_type, method: "", phase: entry.phase_name ?? "", eventDate: "", amount: "", kind: "" },
      }));
      setEditTarget(null);
      setDialog({ title: "تغییرات ذخیره شد", lines: [`${entry.tx_type}${entry.phase_name ? ` · ${entry.phase_name}` : ""}`] });
    } catch (error) {
      setToast(`ارسال انجام نشد: ${messageOf(error)}`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function submitShare(draft: DocumentDraft) {
    const pass = requirePassphrase();
    if (!pass) return;
    setBusy(true);
    try {
      await sendDocument(pass, draft, setProgress);
      const queue = await queuedDocuments();
      const entry = queue.find(item => item.name === `${draft.id}.json`);
      const item: FieldItem = { id: draft.id, caption: draft.caption, entry: draft.entry, projectId: draft.projectId, projectName: draft.projectName, receivedAt: new Date().toISOString(), mode: draft.mode, status: draft.entry ? "review" : "pending", photos: draft.photos.length, queueStatus: entry ? (entry.attempts ? "retry" : "waiting") : undefined };
      setItems(current => [item, ...current]);
      setShared(null); setTab("documents");
    } catch (error) { setToast(`ارسال انجام نشد: ${messageOf(error)}`); }
    finally { setBusy(false); setProgress(null); }
  }

  async function removeDocument(item: FieldItem) {
    const pass = requirePassphrase();
    if (!pass) return;
    setBusy(true);
    setProgress("حذف سند…");
    try {
      await withTimeout(accessToken(true), SIGN_IN_WAIT_MS, SIGN_IN_FAILED);
      await withTimeout(sendDelete(pass, item.id), UPLOAD_WAIT_MS, UPLOAD_TOO_SLOW);
      setItems((current) => current.filter((existing) => existing.id !== item.id));
      setDeleteTarget(null);
      setDialog({ title: "سند حذف شد", lines: [item.caption || "سند بدون شرح", "از دسکتاپ هم پاک می‌شود وقتی آن را بخواند."] });
    } catch (error) {
      setToast(`حذف انجام نشد: ${messageOf(error)}`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function decide(item: FieldItem, decision: "approve" | "reject", entry: Entry, project: Project | null | undefined) {
    const pass = requirePassphrase();
    if (!pass) return;
    setBusy(true);
    setProgress("ارسال تصمیم…");
    try {
      await withTimeout(accessToken(true), SIGN_IN_WAIT_MS, SIGN_IN_FAILED);
      await withTimeout(sendEdit(pass, item.id, entry.receipt_text, undefined, { entry, projectId: project?.id, projectName: project?.name }), UPLOAD_WAIT_MS, UPLOAD_TOO_SLOW);
      await withTimeout(sendDecision(pass, item.id, decision), UPLOAD_WAIT_MS, UPLOAD_TOO_SLOW);
      setItems((current) =>
        current.map((existing) =>
          existing.id === item.id ? { ...existing, caption: entry.receipt_text, entry, projectId: project?.id, projectName: project?.name, status: "decided", decision, decidedBy: "phone" } : existing,
        ),
      );
      setWizardTarget(null);
      setDialog({
        title: decision === "approve" ? "تأیید ثبت شد" : "رد ثبت شد",
        lines: [`${item.caption || "سند"} ${decision === "approve" ? "تأیید" : "رد"} شد.`, "دسکتاپ بعد از خواندن، همین وضعیت را نشان می‌دهد."],
      });
    } catch (error) {
      setToast(`تصمیم ارسال نشد: ${messageOf(error)}`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function submitDaily(report: DailyReport) {
    const pass = requirePassphrase();
    if (!pass) {
      setDailyOpen(false);
      return;
    }
    setBusy(true);
    setProgress("ارسال گزارش…");
    try {
      await withTimeout(accessToken(true), SIGN_IN_WAIT_MS, SIGN_IN_FAILED);
      await withTimeout(sendReport(pass, report), UPLOAD_WAIT_MS, UPLOAD_TOO_SLOW);
      setReports((current) => [report, ...current]);
      setDailyOpen(false);
      setDialog({ title: "گزارش روزانه ثبت شد", lines: [`${report.reportDate} · ${report.phase || "بدون فاز"}`] });
    } catch (error) {
      setToast(`ارسال گزارش انجام نشد: ${messageOf(error)}`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          BARKAV<span>Field</span>
        </div>
        <div className="avatar" aria-hidden="true">
          پ
        </div>
      </header>

      {tab === "documents" && (
        <>
          <section className="glass hero">
            <p className="kicker">{persianLongDate()}</p>
            <button className="btn-primary" type="button" title="ثبت دستی یک سند تازه با ویزارد" aria-description="ثبت دستی یک سند تازه با ویزارد" disabled={busy} onClick={() => { setShareNeedsPass(true); setShared({ id: crypto.randomUUID(), mode: "quick", caption: "", photos: [], source: "manual" }); }}>
              <CameraIcon /> ثبت سند جدید
            </button>
          </section>

          <DocumentsList
            items={items}
            busy={busy}
            onEdit={(item) => setEditTarget(item)}
            onDelete={(item) => setDeleteTarget(item)}
            onWizard={(item) => { if (requirePassphrase()) setWizardTarget(item); }}
          />
        </>
      )}

      {tab === "review" && <ReviewScreen passphrase={passphrase} />}
      {tab === "reports" && (
        <>
          <section className="glass hero">
            <p className="kicker">{persianLongDate()}</p>
            <button className="btn-primary" type="button" title="باز کردن فرم گزارش روزانه" aria-description="باز کردن فرم گزارش روزانه" disabled={busy} onClick={() => setDailyOpen(true)}>
              ثبت گزارش روزانه
            </button>
          </section>
          <h3 className="section-title">گزارش‌های ثبت‌شده</h3>
          {reports.length === 0 ? (
            <p className="empty">هنوز گزارشی ثبت نشده است.</p>
          ) : (
            <ul className="list">
              {reports.map((report) => (
                <li className="glass item" key={report.id}>
                  <div className="item-body">
                    <strong>{report.reportDate}</strong>
                    <small>
                      {report.phase || "بدون فاز"} · {report.weather || "بدون آب‌وهوا"}
                      {report.temperature ? ` · ${toFa(report.temperature)} درجه` : ""}
                    </small>
                    <small>{report.body}</small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === "settings" && (
        <>
          <section className="glass settings-card">
            <strong>حساب Google</strong>
              <p>{connected ? "به Google Drive وصل است." : "هنوز وصل نیست. برای ارسال و خواندن سندها لازم است."}</p>
            <div className="actions">
              {!connected && (
                <button className="btn-primary" type="button" title="ورود با حساب Google برای اتصال به Drive" aria-description="ورود با حساب Google برای اتصال به Drive" onClick={signIn}>
                  ورود با Google
                </button>
              )}
              {connected && passphrase && (
                <button className="btn-ghost" type="button" title="دریافت دوبارهٔ فهرست سندها از Drive" aria-description="دریافت دوبارهٔ فهرست سندها از Drive" onClick={() => passphrase && refresh(passphrase)}>
                  به‌روزرسانی فهرست
                </button>
              )}
            </div>
          </section>

          <section className="glass settings-card">
            <strong>عبارت عبور</strong>
            <p>
              {passphrase
                ? (isNativeApp() ? "روی همین گوشی رمزگذاری شده است." : "تا پایان نشست مرورگر نگهداری می‌شود.")
                : "عبارت عبور را وارد کن. اگر آن را گم کنی، سندهای رمزشده قابل خواندن نیستند."}
            </p>
            {!passphrase && (
              <div className="field">
                <label htmlFor="passphrase">عبارت عبور</label>
                <input
                  id="passphrase"
                  className="input"
                  type="password"
                  autoComplete="off"
                  value={passphraseDraft}
                  onChange={(event) => setPassphraseDraft(event.target.value)}
                />
                <div className="actions">
                  <button className="btn-primary" type="button" title="ذخیرهٔ عبارت عبور فقط روی این گوشی" aria-description="ذخیرهٔ عبارت عبور فقط روی این گوشی" disabled={!passphraseDraft.trim()} onClick={saveTypedPassphrase}>
                    ذخیره روی این گوشی
                  </button>
                </div>
              </div>
            )}
            {passphrase && (
              <div className="actions">
                <button className="btn-ghost" type="button" title="پاک کردن عبارت عبور از این گوشی" aria-description="پاک کردن عبارت عبور از این گوشی" onClick={forgetPassphrase}>
                  حذف از این گوشی
                </button>
              </div>
            )}
          </section>
        </>
      )}

      <nav className="tabs" aria-label="بخش‌ها">
        <div className="glass tabs-inner">
          <button type="button" title="نمایش و مدیریت سندها" aria-description="نمایش و مدیریت سندها" className={tab === "documents" ? "on" : ""} onClick={() => setTab("documents")}>
            <ReceiptIcon />
            سندها
          </button>
          <button type="button" title="بازبینی سندهای پروژه" aria-description="بازبینی سندهای پروژه" className={tab === "review" ? "on" : ""} onClick={() => setTab("review")}><ReceiptIcon />در دست بررسی</button>
          <button type="button" title="نمایش و ثبت گزارش روزانه" aria-description="نمایش و ثبت گزارش روزانه" className={tab === "reports" ? "on" : ""} onClick={() => setTab("reports")}>
            <ReportIcon />
            گزارش روزانه
          </button>
          <button type="button" title="تنظیم اتصال و عبارت عبور" aria-description="تنظیم اتصال و عبارت عبور" className={tab === "settings" ? "on" : ""} onClick={() => setTab("settings")}>
            <GearIcon />
            تنظیمات
          </button>
        </div>
      </nav>

      {wizardTarget && passphrase && (
        <ShareConfirm key={`wizard-${wizardTarget.id}`} draft={{ id: wizardTarget.id, mode: wizardTarget.mode, caption: wizardTarget.caption, entry: wizardTarget.entry, projectId: wizardTarget.projectId, projectName: wizardTarget.projectName, photos: [] }} passphrase={passphrase} busy={busy} onCancel={() => setWizardTarget(null)} onSend={() => {}} onDecision={(entry, decision, project) => decide(wizardTarget, decision, entry, project)} />
      )}

      {editTarget && passphrase && (
        <ShareConfirm key={`edit-${editTarget.id}`} draft={{ id: editTarget.id, mode: "detailed", caption: editTarget.caption, entry: editTarget.entry, projectId: editTarget.projectId, projectName: editTarget.projectName, photos: [] }} passphrase={passphrase} busy={busy} onCancel={() => setEditTarget(null)} onSend={submitEdit} />
      )}

      {shared && (passphrase ? <ShareConfirm key={shared.id} draft={shared} passphrase={passphrase} busy={busy} onCancel={() => setShared(null)} onSend={submitShare} /> : shareNeedsPass ? <div className="sheet-backdrop" role="dialog"><div className="sheet"><p>برای ارسال ابتدا عبارت عبور را در تنظیمات وارد کن.</p><button className="btn-primary" onClick={() => { setTab("settings"); setShareNeedsPass(false); }}>تنظیمات</button><button className="btn-ghost" onClick={() => setShared(null)}>انصراف</button></div></div> : null)}

      {dailyOpen && <DailyReportSheet busy={busy} onClose={() => setDailyOpen(false)} onSave={submitDaily} />}

      {deleteTarget && (
        <ConfirmAction
          title="حذف سند؟"
          lines={[deleteTarget.caption || "سند بدون شرح", "سند و عکس‌هایش از همه‌ی جاها حذف می‌شوند. این کار برگشت ندارد."]}
          confirmLabel="بله، حذف کن"
          danger
          busy={busy}
          onConfirm={() => removeDocument(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {busy && progress && (
        <div className="toast progress" role="status">
          {progress}
        </div>
      )}

      {toast && !busy && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      {dialog && <ConfirmDialog title={dialog.title} lines={dialog.lines} onClose={() => setDialog(null)} />}
    </div>
  );
}
