// FD-23: synthetic sealed review contract and decision exchange.
import { expect, it, vi } from "vitest";
import { open, seal } from "../src/crypto/envelope";
import { loadPending, parsePending, sendReviewDecision } from "../src/sync/review";
import type { Transport } from "../src/transport/transport";

it("parses a sealed project list and writes a sealed decision", async () => {
 const item = {id:"item", date:"2026-01-01", tx_type:"ورودی", text:"متن", status:"pending", attachment_names:[]};
 const bytes = await seal({version:1, items:[item]}, "test passphrase");
 const put = vi.fn(async () => "id");
 const transport: Transport = {list:vi.fn(async () => [{id:"pending",name:"pending.json",modified:"2026"}]), get:vi.fn(async () => bytes), put, remove:vi.fn()};
 expect(await loadPending("12345678", "test passphrase", transport)).toEqual([item]);
 const entry = {tx_type:"ورودی", receipt_text:"ویرایش"};
 await sendReviewDecision("12345678", "test passphrase", "item", "approve", entry, transport);
 expect(put.mock.calls[0][0]).toBe("review/12345678/decisions");
 expect(await open(put.mock.calls[0][2], "test passphrase")).toMatchObject({item_id:"item", decision:"approve", entry});
 expect(() => parsePending({version:1,items:[{...item,attachment_names:[3]}]})).toThrow();
 expect(() => parsePending({version:1,items:[{...item,sub_type:3}]})).toThrow();
});
