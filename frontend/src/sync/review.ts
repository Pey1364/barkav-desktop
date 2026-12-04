// FD-23: sealed project review lists and decisions.
import { open, seal } from "../crypto/envelope";
import { getTransport, type Transport } from "../transport/transport";
import type { Entry } from "./service";

export interface PendingItem { id: string; date: string; tx_type: string; text: string; status: string; attachment_names: string[]; wizard_fields?: Record<string, string>; amount?: string | number; sub_type?: string; phase_id?: string; phase_name?: string; subphase_id?: string; subphase_name?: string }
function path(code: string): string { if (!/^[0-9]{8}$/.test(code)) throw new Error("کد پروژه معتبر نیست."); return `review/${code}`; }
export function parsePending(value: unknown): PendingItem[] {
  if (!value || typeof value !== "object" || (value as any).version !== 1 || !Array.isArray((value as any).items)) throw new Error("فهرست بررسی معتبر نیست.");
  return (value as any).items.map((item: any) => {
    if (!item || ["id", "date", "tx_type", "text", "status"].some(k => typeof item[k] !== "string") || !item.id || !Array.isArray(item.attachment_names) || item.attachment_names.some((n: unknown) => typeof n !== "string") || ["sub_type", "phase_id", "phase_name", "subphase_id", "subphase_name"].some(k => item[k] !== undefined && typeof item[k] !== "string") || (item.amount !== undefined && typeof item.amount !== "string" && typeof item.amount !== "number")) throw new Error("فهرست بررسی معتبر نیست.");
    if (item.wizard_fields !== undefined && (!item.wizard_fields || typeof item.wizard_fields !== "object" || Array.isArray(item.wizard_fields) || Object.values(item.wizard_fields).some(v => typeof v !== "string"))) throw new Error("فهرست بررسی معتبر نیست.");
    return item as PendingItem;
  });
}
export async function loadPending(code: string, passphrase: string, transport: Transport = getTransport()): Promise<PendingItem[]> {
  const files = (await transport.list(path(code))).filter(f => f.name === "pending.json");
  if (!files.length) return [];
  files.sort((a, b) => b.modified.localeCompare(a.modified));
  return parsePending(await open(await transport.get(files[0].id), passphrase));
}
export async function sendReviewDecision(code: string, passphrase: string, itemId: string, decision: "approve" | "reject", entry: Entry, transport: Transport = getTransport(true)): Promise<void> {
  if (!itemId || !entry.tx_type || !entry.receipt_text.trim()) throw new Error("نوع تراکنش و متن رسید الزامی است.");
  const id = crypto.randomUUID();
  await transport.put(`${path(code)}/decisions`, `${id}.json`, await seal({ item_id: itemId, decision, entry, decided_at: new Date().toISOString() }, passphrase));
}
