// What the phone sends to Google Drive and reads back. Every change is one sealed file in the inbox
// folder; the desktop reads the same folder when it opens (FD-05, FD-12, ADR-0006 and ADR-0007).
import type { DailyReport } from "../capture/DailyReportSheet";
import { open, seal, toBase64, type Payload } from "../crypto/envelope";
import type { FieldItem, ReviewInfo } from "../data/sample";
import { getTransport } from "../transport/transport";
import { enqueue, retryOutbox, queuedDocuments } from "../queue/outbox";
import { INBOX_FOLDER_NAME } from "../config";
import { toAsciiDigits, toFa } from "../lib/digits";
import { plainAmount } from "../lib/format";
import { compressToJpeg } from "../media/compress";

export interface ReviewInput {
  title: string;
  /** The transaction type, sent as transaction_type (the desktop wizard field). */
  method: string;
  /** The construction phase, e.g. "۰۳ - طراحی". */
  phase: string;
  eventDate: string;
  amount: string;
  documentKind: "financial" | "non_financial";
}

export interface Entry { wizard_fields?: Record<string, string>; date?: string; amount?: string; tx_type: string; sub_type?: string; phase_id?: string; phase_name?: string; subphase_id?: string; subphase_name?: string; receipt_text: string }

export interface DocumentDraft {
  id: string;
  entry?: Entry;
  mode: "quick" | "detailed";
  caption: string;
  photos: File[];
  review?: ReviewInput;
  projectId?: string;
  projectName?: string;
  source?: "share" | "camera" | "gallery" | "manual";
  files?: File[];
}

export interface InboxState {
  items: FieldItem[];
  reports: DailyReport[];
  /** Files that could not be opened (wrong passphrase or damaged). Their contents are never shown. */
  failed: number;
}

function reviewPayload(review: ReviewInput): Payload {
  return {
    title: review.title,
    transaction_type: review.method,
    phase: review.phase,
    event_date: toAsciiDigits(review.eventDate).trim(),
    amount: plainAmount(review.amount),
    document_kind: review.documentKind,
  };
}

function reviewFrom(data: unknown): ReviewInfo | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const raw = data as Payload;
  const kind = raw.document_kind === "financial" || raw.document_kind === "non_financial" ? raw.document_kind : "";
  return {
    title: String(raw.title ?? ""),
    method: String(raw.transaction_type ?? ""),
    phase: String(raw.phase ?? ""),
    eventDate: toFa(String(raw.event_date ?? "")),
    amount: String(raw.amount ?? ""),
    kind,
  };
}

async function sendPayload(passphrase: string, fileName: string, payload: Payload): Promise<void> {
  await getTransport(true).put(INBOX_FOLDER_NAME, fileName, await seal(payload, passphrase));
}

/** A new document: photos in order, the caption, and the classification when it was detailed. */
export async function sendDocument(
  passphrase: string,
  draft: DocumentDraft,
  onProgress?: (text: string) => void,
): Promise<void> {
  const images: string[] = [];
  const attachments: {name: string; mime: string; b64: string}[] = [];
  let size = 0;
  const limit = 15 * 1024 * 1024;
  const checkSize = () => { if (size > limit) throw new Error("حجم فایل‌های سند نباید بیشتر از ۱۵ مگابایت باشد."); };
  for (let index = 0; index < draft.photos.length; index += 1) {
    onProgress?.(`آماده‌سازی عکس ${toFa(index + 1)} از ${toFa(draft.photos.length)}…`);
    const bytes = await compressToJpeg(draft.photos[index]);
    size += bytes.length; checkSize();
    images.push(toBase64(bytes));
  }
  for (const file of draft.files ?? []) {
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) throw new Error("نوع فایل پیوست پشتیبانی نمی‌شود.");
    size += file.size;
    checkSize();
    attachments.push({ name: file.name, mime: file.type, b64: toBase64(new Uint8Array(await file.arrayBuffer())) });
  }
  if (!images.length && !attachments.length && !draft.caption.trim()) throw new Error("متن یا فایل سند را وارد کن.");
  onProgress?.("رمزنگاری و ارسال به Drive…");
  const payload: Payload = {
    kind: "document",
    id: draft.id,
    mode: draft.mode,
    caption: draft.caption,
    received_at: new Date().toISOString(),
    images_b64: images,
    client_id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    ...(attachments.length ? {attachments} : {}),
    ...(draft.source ? {source: draft.source} : {}),
    ...(draft.projectId ? {project_id: draft.projectId} : {}),
    ...(draft.projectName ? {project_name: draft.projectName} : {}),
  };
  if (draft.entry) payload.entry = draft.entry;
  if (draft.review) payload.review = reviewPayload(draft.review);
  await enqueue(String(payload.client_id), `${draft.id}.json`, await seal(payload, passphrase));
  await retryOutbox(true, true);
}

/** Wizard answers for a quick document that the phone is completing. */
export async function sendClassification(passphrase: string, itemId: string, review: ReviewInput): Promise<void> {
  await sendEdit(passphrase, itemId, undefined, review);
}

/** Change a document's caption and/or its classification. The desktop applies the latest change it reads. */
export async function sendEdit(passphrase: string, itemId: string, caption: string | undefined, review?: ReviewInput, wizard?: { entry: Entry; projectId?: string; projectName?: string }): Promise<void> {
  const payload: Payload = { kind: "document_edit", id: itemId };
  if (caption !== undefined) payload.caption = caption;
  if (review) payload.review = reviewPayload(review);
  if (wizard) {
    payload.entry = wizard.entry;
    if (wizard.projectId) payload.project_id = wizard.projectId;
    if (wizard.projectName) payload.project_name = wizard.projectName;
  }
  await sendPayload(passphrase, `${crypto.randomUUID()}.json`, payload);
}

/** Delete a document everywhere. The desktop removes it and ignores any later copy of it. */
export async function sendDelete(passphrase: string, itemId: string): Promise<void> {
  await sendPayload(passphrase, `${crypto.randomUUID()}.json`, { kind: "document_delete", id: itemId });
}

/** Approve or reject an item from the phone. The desktop applies the first decision it reads. */
export async function sendDecision(passphrase: string, itemId: string, decision: "approve" | "reject"): Promise<void> {
  await sendPayload(passphrase, `${crypto.randomUUID()}.json`, {
    kind: "review_decision",
    item_id: itemId,
    decision,
    decided_at: new Date().toISOString(),
  });
}

/** A daily report, with the Persian date sent as YYYY-MM-DD in the Jalali calendar. */
export async function sendReport(passphrase: string, report: DailyReport): Promise<void> {
  await sendPayload(passphrase, `${report.id}.json`, {
    kind: "daily_report",
    id: report.id,
    report_date: toAsciiDigits(report.reportDate).replace(/\//g, "-"),
    calendar: "jalali",
    body: report.body,
    phase: report.phase,
    weather: report.weather,
    temperature: report.temperature,
  });
}

function itemFrom(payload: Payload, classification: Payload | undefined, edit: Payload | undefined): FieldItem {
  const quick = payload.mode === "quick";
  const images = Array.isArray(payload.images_b64) ? payload.images_b64.length : 0;
  const reviewSource = edit?.review ?? classification ?? payload.review;
  const entry = edit?.entry ?? payload.entry;
  return {
    id: String(payload.id),
    caption: String(edit?.caption ?? payload.caption ?? ""),
    receivedAt: String(payload.received_at),
    mode: quick ? "quick" : "detailed",
    status: quick && !reviewSource && !entry ? "pending" : "review",
    photos: images,
    entry: entry && typeof entry === "object" ? entry as Entry : undefined,
    projectId: typeof (edit?.project_id ?? payload.project_id) === "string" ? String(edit?.project_id ?? payload.project_id) : undefined,
    projectName: typeof (edit?.project_name ?? payload.project_name) === "string" ? String(edit?.project_name ?? payload.project_name) : undefined,
    review: reviewFrom(reviewSource),
  };
}

function reportFrom(payload: Payload): DailyReport {
  return {
    id: String(payload.id),
    reportDate: toFa(String(payload.report_date ?? "").replace(/-/g, "/")),
    phase: String(payload.phase ?? ""),
    weather: String(payload.weather ?? ""),
    temperature: String(payload.temperature ?? ""),
    body: String(payload.body ?? ""),
  };
}

/** Read the inbox folder and open every file with the passphrase. Newest documents come first. */
export async function loadInbox(passphrase: string): Promise<InboxState> {
  const transport = getTransport();
  const queued = await queuedDocuments();
  let ids: {id: string; name: string; modified: string}[];
  try { ids = await transport.list(INBOX_FOLDER_NAME); }
  catch (error) { if (!queued.length) throw error; ids = []; }

  const documents: Payload[] = [];
  const reports: DailyReport[] = [];
  const classifications = new Map<string, Payload>();
  const edits = new Map<string, Payload>();
  const deleted = new Set<string>();
  const decisions = new Map<string, "approve" | "reject">();
  // The desktop publishes its own outcome; it is the final word, so it overrides the phone's decision.
  const desktopOutcomes = new Map<string, "approve" | "reject">();
  let failed = 0;

  for (const { id } of ids) {
    try {
      const payload = await open(await transport.get(id), passphrase);
      if (payload.kind === "document") documents.push(payload);
      else if (payload.kind === "daily_report") reports.push(reportFrom(payload));
      else if (payload.kind === "review_classification") {
        classifications.set(String(payload.item_id), (payload.review ?? {}) as Payload);
      } else if (payload.kind === "document_edit") {
        // Files come oldest first, so a later edit replaces an earlier one.
        edits.set(String(payload.id), { ...edits.get(String(payload.id)), ...payload });
      } else if (payload.kind === "document_delete") {
        deleted.add(String(payload.id));
      } else if (payload.kind === "review_decision") {
        decisions.set(String(payload.item_id), payload.decision === "reject" ? "reject" : "approve");
      } else if (payload.kind === "review_status") {
        desktopOutcomes.set(String(payload.item_id), payload.status === "rejected" ? "reject" : "approve");
      }
    } catch {
      failed += 1;
    }
  }

  // An upload can succeed remotely while its response is lost. A retry may
  // create a second Drive file for the same sealed document.
  const seenClients = new Set<string>();
  const items = documents
    .reverse()
    .filter((payload) => {
      if (typeof payload.client_id !== "string" || !payload.client_id) return true;
      if (seenClients.has(payload.client_id)) return false;
      seenClients.add(payload.client_id);
      return true;
    })
    .filter((payload) => !deleted.has(String(payload.id)))
    .map((payload) => {
      const id = String(payload.id);
      const item = itemFrom(payload, classifications.get(id), edits.get(id));
      const desktop = desktopOutcomes.get(id);
      if (desktop) return { ...item, status: "decided" as const, decision: desktop, decidedBy: "desktop" as const };
      const phone = decisions.get(id);
      return phone ? { ...item, status: "decided" as const, decision: phone, decidedBy: "phone" as const } : item;
    });
  for (const entry of queued) {
    try {
      const payload = await open(entry.bytes, passphrase);
      if (payload.kind !== "document") continue;
      const index = items.findIndex(item => item.id === String(payload.id));
      const queueStatus = entry.attempts ? "retry" as const : "waiting" as const;
      if (index >= 0) items[index] = {...items[index], queueStatus};
      else items.unshift({...itemFrom(payload, undefined, undefined), queueStatus});
    } catch { failed += 1; }
  }
  return { items, reports: reports.reverse(), failed };
}
