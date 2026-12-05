// FD-27: Validate and load the sealed desktop entries feed without retaining a passphrase.
import { open } from "../crypto/envelope";
import { getTransport, type Transport } from "../transport/transport";

export type EntryStatus = "approved" | "review" | "rejected" | "hidden";
export interface DesktopRow {
  received_at?: string; created_at?: string;
  id: string; row_number: number; status: EntryStatus; status_color: string;
  date: string; tx_type: string; sub_type: string; amount: string; description: string;
  phase: string; subphase: string; party: string; source: string; fields: Record<string, string>;
}
export interface EntriesFeed { version: 1; project_id: string; project_name: string; exported_at: string; rows: DesktopRow[] }
const textFields = ["id", "status_color", "date", "tx_type", "sub_type", "amount", "description", "phase", "subphase", "party", "source"] as const;
export function parseEntries(value: unknown, projectId?: string): EntriesFeed {
  const invalid = () => new Error("فهرست تراکنش‌ها معتبر نیست.");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  const feed = value as Record<string, unknown>;
  if (feed.version !== 1 || typeof feed.project_id !== "string" || !/^[0-9]{8}$/.test(feed.project_id) || (projectId !== undefined && feed.project_id !== projectId) || typeof feed.project_name !== "string" || typeof feed.exported_at !== "string" || !Array.isArray(feed.rows)) throw invalid();
  const seen = new Set<string>();
  const rows = feed.rows.map((value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
    const row = value as Record<string, unknown>;
    if (textFields.some(key => typeof row[key] !== "string") || !row.id || seen.has(row.id as string) || !Number.isInteger(row.row_number) || !["approved", "review", "rejected", "hidden"].includes(row.status as string) || !row.fields || typeof row.fields !== "object" || Array.isArray(row.fields) || Object.values(row.fields).some(v => typeof v !== "string")) throw invalid();
    seen.add(row.id as string);
    return Object.fromEntries([...textFields.map(key => [key, row[key]]), ["row_number", row.row_number], ["status", row.status], ["fields", row.fields], ...(["received_at", "created_at"] as const).filter(key => typeof row[key] === "string").map(key => [key, row[key]])]) as unknown as DesktopRow;
  });
  return { version: 1, project_id: feed.project_id, project_name: feed.project_name, exported_at: feed.exported_at, rows };
}
export function mergeEntries(existing: DesktopRow[], incoming: DesktopRow[]): DesktopRow[] {
  const merged = new Map(existing.map(row => [row.id, row]));
  for (const row of incoming) merged.set(row.id, row);
  return [...merged.values()];
}
export async function openEntries(bytes: Uint8Array, passphrase: string, projectId: string): Promise<EntriesFeed> {
  return parseEntries(await open(bytes, passphrase), projectId);
}
export async function loadEntries(projectId: string, passphrase: string, transport: Transport = getTransport()): Promise<EntriesFeed> {
  if (!/^[0-9]{8}$/.test(projectId)) throw new Error("کد پروژه معتبر نیست.");
  const files = (await transport.list("meta/entries")).filter(file => file.name === `${projectId}.json`).sort((a, b) => b.modified.localeCompare(a.modified));
  if (!files.length) throw new Error("فهرست تراکنش‌های این پروژه پیدا نشد.");
  return openEntries(await transport.get(files[0].id), passphrase, projectId);
}
