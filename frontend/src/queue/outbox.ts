// FD-18: Persistent sealed-only outbox. No passphrase or document plaintext is stored.
import { INBOX_FOLDER_NAME } from "../config";
import { getTransport } from "../transport/transport";

export interface QueuedDocument { clientId: string; name: string; bytes: Uint8Array; attempts: number; nextAttempt: number }
const DB = "barkav-field-outbox";
function database(): Promise<IDBDatabase> { return new Promise((resolve, reject) => {
  const request = indexedDB.open(DB, 1);
  request.onupgradeneeded = () => request.result.createObjectStore("documents", {keyPath: "clientId"});
  request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
}); }
async function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("documents", mode); const req = operation(tx.objectStore("documents"));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error); }; tx.onabort = () => { db.close(); reject(tx.error); };
  });
}
function changed() { if (typeof window !== "undefined") window.dispatchEvent(new Event("barkav-outbox-change")); }
export async function queuedDocuments(): Promise<QueuedDocument[]> { return transaction("readonly", s => s.getAll()); }
export async function enqueue(clientId: string, name: string, bytes: Uint8Array): Promise<void> {
  await transaction("readwrite", s => s.add({clientId, name, bytes, attempts: 0, nextAttempt: 0})).catch(async () => {
    if (!(await queuedDocuments()).some(x => x.clientId === clientId)) throw new Error("ذخیره در صف ارسال انجام نشد.");
  }); changed();
}
/** Replaces the sealed bytes of a queued document (used when the passphrase changes). */
export async function replaceQueued(clientId: string, bytes: Uint8Array): Promise<void> {
  const current = (await queuedDocuments()).find(item => item.clientId === clientId);
  if (current) await transaction("readwrite", s => s.put({ ...current, bytes }));
  changed();
}
let running: Promise<void> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
export function retryOutbox(force = false, interactive = false): Promise<void> {
  if (running) return running;
  running = (async () => {
    if (timer) clearTimeout(timer);
    for (const item of await queuedDocuments()) {
      if (!force && item.nextAttempt > Date.now()) continue;
      try {
        await getTransport(interactive).put(INBOX_FOLDER_NAME, item.name, item.bytes);
        await transaction("readwrite", s => s.delete(item.clientId));
      } catch {
        item.attempts++; item.nextAttempt = Date.now() + Math.min(300000, 5000 * 2 ** Math.min(item.attempts - 1, 6));
        await transaction("readwrite", s => s.put(item));
      }
      changed();
    }
    const pending = await queuedDocuments();
    if (pending.length && typeof window !== "undefined") timer = setTimeout(() => { void retryOutbox().catch(() => undefined); }, Math.max(1000, Math.min(...pending.map(x => x.nextAttempt)) - Date.now()));
  })().finally(() => { running = undefined; });
  return running;
}
if (typeof window !== "undefined" && typeof indexedDB !== "undefined") {
  window.addEventListener("online", () => { void retryOutbox(true).catch(() => undefined); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void retryOutbox(true).catch(() => undefined); });
  void retryOutbox().catch(() => undefined);
}
