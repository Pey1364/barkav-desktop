import { ReviewScreen } from "./review/ReviewScreen";
import { EntriesList } from "./documents/EntriesList";
import { ShareConfirm } from "./share/ShareConfirm";
import { useShare } from "./share/useShare";
import type { DocumentDraft, Entry } from "./sync/service";
import type { Project } from "./projects/projects";
import { useCallback, useEffect, useState } from "react";
import { DocumentsList } from "./documents/DocumentsList";
import type { FieldItem } from "./data/sample";
import type { DailyReport } from "./capture/DailyReportSheet";
import { rowsForProject, rowToItem, type EntryRow } from "./data/localRows";
import type { DesktopRow } from "./sync/entries";
import { accessToken, preloadGoogle } from "./drive/gis";
import { CameraIcon, UserIcon } from "./icons";
import { withTimeout } from "./lib/async";
import { toFa } from "./lib/digits";
import { persianLongDate } from "./lib/persianDate";
import { clearPassphrase, loadPassphrase } from "./settings/passphrase";
import { changePassphrase, loadProfile, saveProfile, signOut, type Profile } from "./settings/profile";
import { applyTheme, loadTheme, type Theme } from "./settings/theme";
import { closeApp, decideBack, registerBackButton } from "./native/backButton";
import { ProfilePanel } from "./profile/ProfilePanel";
import { TabBar, type Tab } from "./ui/TabBar";
import { hint } from "./ui/hint";
import { ConfirmAction, ConfirmDialog } from "./ui/Confirm";
import { loadInbox, sendDecision, sendDelete, sendDocument, sendEdit } from "./sync/service";
import { queuedDocuments, retryOutbox } from "./queue/outbox";
import { isNativeApp } from "./native/camera";
import { Capacitor, registerPlugin } from "@capacitor/core";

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

// The back handler always reads the latest screen state; there is one App per page.
let backHandler: () => void = () => undefined;
let lastBackAt = 0;

export function App() {
  const [shareNeedsPass, setShareNeedsPass] = useState(true);
  const [shared, setShared] = useState<DocumentDraft | null>(null);
  const onShareError = useCallback((message: string) => setToast(message), []);
  const onShare = useCallback((draft: DocumentDraft) => { setShareNeedsPass(true); setShared(draft); }, []);
  useShare(onShare, onShareError);
  const [tab, setTab] = useState<Tab>("home");
  const [passphrase, setPassphrase] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  useEffect(() => { applyTheme(theme); }, [theme]);
  const [items, setItems] = useState<FieldItem[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [feedRows, setFeedRows] = useState<Record<string, DesktopRow[]>>({});
  const [loadedAt, setLoadedAt] = useState<Record<string, string>>({});
  const [desktopReviewOpen, setDesktopReviewOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<FieldItem | null>(null);
  const [wizardTarget, setWizardTarget] = useState<FieldItem | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<FieldItem[] | null>(null);
  const [exitConfirm, setExitConfirm] = useState(false);
  const [signOutConfirm, setSignOutConfirm] = useState(false);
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
      const text = button.getAttribute("aria-description") || button.title || button.getAttribute("aria-label") || button.textContent?.trim();
      if (!text) return;
      cancel(); held = null;
      timer = window.setTimeout(() => { held = button; setToast(text); }, 650);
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
    setToast("اول عبارت عبور را در نمایه ذخیره کن.");
    setProfileOpen(true);
    return null;
  }

  async function savePassphraseValue(value: string) {
    setBusy(true);
    try {
      const { resealed } = await changePassphrase(passphrase, value);
      const next = value.trim();
      setPassphrase(next);
      setDialog({ title: "عبارت عبور ذخیره شد", lines: [isNativeApp() ? "به‌صورت رمزگذاری‌شده روی این گوشی ذخیره شد." : "تا پایان این نشست مرورگر نگهداری می‌شود.", ...(resealed ? [`${toFa(resealed)} سند صف ارسال دوباره رمزگذاری شد.`] : [])] });
      if (connected) void refresh(next);
    } catch (error) {
      setToast(messageOf(error));
    } finally { setBusy(false); }
  }

  function saveProfileValue(value: Profile) {
    try { setProfile(saveProfile(value)); setToast("ایمیل و نام ذخیره شد."); }
    catch (error) { setToast(messageOf(error)); }
  }

  async function forgetPassphrase() {
    try { await clearPassphrase(); } catch { setToast("حذف عبارت عبور انجام نشد."); return; }
    setPassphrase(null);
    setToast("عبارت عبور از این گوشی پاک شد. سندهای Drive پاک نشده‌اند.");
  }

  async function exitApp() {
    if (!(await closeApp())) setToast("بستن برنامه فقط در برنامهٔ اندروید ممکن است.");
  }

  async function doSignOut() {
    try { await signOut(); } catch { setToast("خروج کامل انجام نشد."); return; }
    setPassphrase(null); setConnected(false); setItems([]); setReports([]); setFeedRows({}); setLoadedAt({});
    setSignOutConfirm(false); setProfileOpen(false); setTab("home");
    setToast("از حساب خارج شدی. دفعهٔ بعد باید دوباره وارد Google شوی و عبارت عبور را بدهی.");
  }

  function feedLoaded(projectId: string, rows: DesktopRow[]) {
    setFeedRows(current => {
      const merged = new Map((current[projectId] ?? []).map(row => [row.id, row]));
      for (const row of rows) merged.set(row.id, row);
      return { ...current, [projectId]: [...merged.values()] };
    });
    setLoadedAt(current => ({ ...current, [projectId]: new Date().toLocaleString("fa-IR") }));
  }

  function itemOf(row: EntryRow): FieldItem {
    return items.find(item => item.id === row.itemId) ?? rowToItem(row, project?.name);
  }

  function backToReview(rows: EntryRow[]) {
    const itemIds = rows.filter(row => row.origin === "item").map(row => row.itemId);
    const feedIds = rows.filter(row => row.origin === "feed").map(row => row.id);
    setItems(current => current.map(item => itemIds.includes(item.id) ? { ...item, status: "review", decision: undefined, decidedBy: undefined } : item));
    if (project) setFeedRows(current => ({ ...current, [project.id]: (current[project.id] ?? []).map(row => feedIds.includes(row.id) ? { ...row, status: "review" } : row) }));
    setToast("ردیف‌ها به «ثبت دیتا» برگشتند. این تغییر فقط روی همین گوشی است.");
  }

  // The Android back button: close the top screen, else go Home, else ask before leaving.
  backHandler = () => {
    const now = Date.now();
    const action = decideBack({
      overlayOpen: !!(dialog || deleteTargets || signOutConfirm || wizardTarget || editTarget || shared || profileOpen),
      tab, exitConfirmOpen: exitConfirm, sinceLastBackMs: now - lastBackAt,
    });
    lastBackAt = now;
    if (action === "dismiss-exit-confirm") setExitConfirm(false);
    else if (action === "confirm-exit") setExitConfirm(true);
    else if (action === "go-home") setTab("home");
    else if (action === "close-overlay") {
      if (dialog) setDialog(null);
      else if (signOutConfirm) setSignOutConfirm(false);
      else if (deleteTargets) setDeleteTargets(null);
      else if (wizardTarget) setWizardTarget(null);
      else if (editTarget) setEditTarget(null);
      else if (shared) setShared(null);
      else setProfileOpen(false);
    }
  };
  useEffect(() => registerBackButton(() => backHandler()), []);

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
      setShared(null); setTab("home");
    } catch (error) { setToast(`ارسال انجام نشد: ${messageOf(error)}`); }
    finally { setBusy(false); setProgress(null); }
  }

  async function removeDocuments(targets: FieldItem[]) {
    const pass = requirePassphrase();
    if (!pass) return;
    setBusy(true);
    setProgress("حذف سند…");
    const removed: string[] = [];
    try {
      await withTimeout(accessToken(true), SIGN_IN_WAIT_MS, SIGN_IN_FAILED);
      for (const item of targets) {
        await withTimeout(sendDelete(pass, item.id), UPLOAD_WAIT_MS, UPLOAD_TOO_SLOW);
        removed.push(item.id);
      }
      setDeleteTargets(null);
      setDialog({ title: removed.length > 1 ? "سندها حذف شدند" : "سند حذف شد", lines: [removed.length > 1 ? `${toFa(removed.length)} سند حذف شد.` : targets[0].caption || "سند بدون شرح", "از دسکتاپ هم پاک می‌شود وقتی آن را بخواند."] });
    } catch (error) {
      setToast(`حذف انجام نشد: ${messageOf(error)}`);
    } finally {
      if (removed.length) setItems((current) => current.filter((existing) => !removed.includes(existing.id)));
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
      setFeedRows((current) => Object.fromEntries(Object.entries(current).map(([key, rows]) => [key, rows.map((row) => row.id === item.id ? { ...row, status: decision === "approve" ? "approved" as const : "rejected" as const } : row)])));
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

  const rows = rowsForProject(project ? feedRows[project.id] ?? [] : [], items, reports, project?.id);
  const entryProps = {
    passphrase, project, onProject: setProject, rows, loadedAt: project ? loadedAt[project.id] : undefined, busy,
    onLoaded: feedLoaded,
    onWizard: (row: EntryRow) => { if (requirePassphrase()) setWizardTarget(itemOf(row)); },
    onEdit: (row: EntryRow) => { if (requirePassphrase()) setEditTarget(itemOf(row)); },
    onToReview: backToReview,
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          BARKAV<span>Field</span>
        </div>
        <button className="avatar" type="button" aria-label="نمایه" {...hint("باز کردن نمایه: حساب، عبارت عبور، پوسته و تنظیمات")} onClick={() => setProfileOpen(true)}>
          <UserIcon />
        </button>
      </header>

      {tab === "home" && (
        <>
          <section className="glass hero">
            <p className="kicker">{persianLongDate()}</p>
            <button className="btn-primary" type="button" {...hint("ثبت دستی یک سند تازه با ویزارد")} disabled={busy} onClick={() => { setShareNeedsPass(true); setShared({ id: crypto.randomUUID(), mode: "quick", caption: "", photos: [], source: "manual" }); }}>
              <CameraIcon /> ثبت سند جدید
            </button>
          </section>

          <DocumentsList
            items={items}
            busy={busy}
            onEdit={(item) => setEditTarget(item)}
            onDelete={(item) => setDeleteTargets([item])}
            onDeleteMany={(targets) => setDeleteTargets(targets)}
            onWizard={(item) => { if (requirePassphrase()) setWizardTarget(item); }}
          />
        </>
      )}

      {tab === "data" && (
        <>
          <EntriesList mode="data" {...entryProps} />
          <button className="btn-ghost" type="button" aria-expanded={desktopReviewOpen} {...hint("نمایش یا پنهان کردن مواردی که دسکتاپ برای بررسی فرستاده است")} onClick={() => setDesktopReviewOpen(!desktopReviewOpen)}>موارد دسکتاپ برای بررسی</button>
          {desktopReviewOpen && <ReviewScreen passphrase={passphrase} />}
        </>
      )}

      {tab === "registered" && <EntriesList mode="registered" {...entryProps} />}

      <TabBar tab={tab} onChange={setTab} />

      {profileOpen && (
        <ProfilePanel
          profile={profile} passphrase={passphrase} connected={connected} theme={theme} busy={busy}
          onTheme={setTheme} onSaveProfile={saveProfileValue} onSavePassphrase={(value) => void savePassphraseValue(value)}
          onSignIn={signIn} onRefresh={() => passphrase && refresh(passphrase)} onForgetPassphrase={forgetPassphrase}
          onExitApp={() => void exitApp()} onSignOut={() => setSignOutConfirm(true)} onClose={() => setProfileOpen(false)}
        />
      )}

      {wizardTarget && passphrase && (
        <ShareConfirm key={`wizard-${wizardTarget.id}`} draft={{ id: wizardTarget.id, mode: wizardTarget.mode, caption: wizardTarget.caption, entry: wizardTarget.entry, projectId: wizardTarget.projectId, projectName: wizardTarget.projectName, photos: [] }} passphrase={passphrase} busy={busy} onCancel={() => setWizardTarget(null)} onSend={() => {}} onDecision={(entry, decision, project) => decide(wizardTarget, decision, entry, project)} />
      )}

      {editTarget && passphrase && (
        <ShareConfirm key={`edit-${editTarget.id}`} draft={{ id: editTarget.id, mode: "detailed", caption: editTarget.caption, entry: editTarget.entry, projectId: editTarget.projectId, projectName: editTarget.projectName, photos: [] }} passphrase={passphrase} busy={busy} onCancel={() => setEditTarget(null)} onSend={submitEdit} />
      )}

      {shared && (passphrase ? <ShareConfirm key={shared.id} draft={shared} passphrase={passphrase} busy={busy} onCancel={() => setShared(null)} onSend={submitShare} /> : shareNeedsPass ? <div className="sheet-backdrop" role="dialog"><div className="sheet"><p>برای ارسال ابتدا عبارت عبور را در نمایه وارد کن.</p><button className="btn-primary" type="button" {...hint("باز کردن نمایه برای وارد کردن عبارت عبور")} onClick={() => { setProfileOpen(true); setShareNeedsPass(false); }}>نمایه</button><button className="btn-ghost" type="button" {...hint("انصراف از ثبت سند")} onClick={() => setShared(null)}>انصراف</button></div></div> : null)}

      {deleteTargets && (
        <ConfirmAction
          title={deleteTargets.length > 1 ? "حذف سندها؟" : "حذف سند؟"}
          lines={[deleteTargets.length > 1 ? `${toFa(deleteTargets.length)} سند انتخاب شده است.` : deleteTargets[0].caption || "سند بدون شرح", "سند و عکس‌هایش از همه‌ی جاها حذف می‌شوند. این کار برگشت ندارد."]}
          confirmLabel="بله، حذف کن"
          danger
          busy={busy}
          onConfirm={() => removeDocuments(deleteTargets)}
          onCancel={() => setDeleteTargets(null)}
        />
      )}

      {exitConfirm && (
        <ConfirmAction title="بستن برنامه؟" lines={["برنامه بسته می‌شود؛ ورود به حساب شما می‌ماند."]} confirmLabel="بله، ببند" onConfirm={() => { setExitConfirm(false); void exitApp(); }} onCancel={() => setExitConfirm(false)} />
      )}

      {signOutConfirm && (
        <ConfirmAction title="خروج از حساب؟" lines={["از Google خارج می‌شوی و عبارت عبور از این گوشی پاک می‌شود.", "دفعهٔ بعد باید دوباره وارد شوی و عبارت عبور را بدهی."]} confirmLabel="بله، خارج شو" danger onConfirm={() => void doSignOut()} onCancel={() => setSignOutConfirm(false)} />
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
