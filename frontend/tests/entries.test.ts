// FD-29: Synthetic entries contract tests.
import { describe, expect, it, vi } from "vitest";
import { loadEntries, mergeEntries, parseEntries } from "../src/sync/entries";
import { seal } from "../src/crypto/envelope";
import type { Transport } from "../src/transport/transport";
const row = { id: "one", row_number: 1, status: "review", status_color: "#112233", date: "1405/01/01", tx_type: "هزینه ساخت", sub_type: "", amount: "12345678901234567890", description: "نمونه", phase: "", subphase: "", party: "", source: "field", fields: { ستون: "متن" } };
const feed = { version: 1, project_id: "12345678", project_name: "نمونه", exported_at: "2026-01-01T00:00:00Z", rows: [row] };
describe("entries feed", () => {
 it("ignores unknown keys and preserves amounts", () => { const r = parseEntries({ ...feed, rows: [{ ...row, extra: true }] }); expect(r.rows[0].amount).toBe(row.amount); expect(r.rows[0]).not.toHaveProperty("extra"); });
 it("rejects wrong projects, invalid amounts and duplicate IDs", () => { expect(() => parseEntries(feed, "87654321")).toThrow(); expect(() => parseEntries({ ...feed, rows: [{ ...row, amount: 12 }] })).toThrow(); expect(() => parseEntries({ ...feed, rows: [row, row] })).toThrow(); });
 it("merges by ID", () => { const r = parseEntries(feed).rows[0]; expect(mergeEntries([r, { ...r, id: "two" }], [{ ...r, status: "approved" }])).toEqual([{ ...r, status: "approved" }, { ...r, id: "two" }]); });
 it("loads the latest sealed Drive file", async () => { const bytes = await seal(feed, "synthetic passphrase"); const t: Transport = { list: vi.fn().mockResolvedValue([{ id: "old", name: "12345678.json", modified: "1" }, { id: "new", name: "12345678.json", modified: "2" }]), get: vi.fn().mockResolvedValue(bytes), put: vi.fn(), remove: vi.fn() }; expect((await loadEntries("12345678", "synthetic passphrase", t)).rows[0].id).toBe("one"); expect(t.list).toHaveBeenCalledWith("meta/entries"); expect(t.get).toHaveBeenCalledWith("new"); }, 20000);
});
