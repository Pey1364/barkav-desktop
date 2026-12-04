// FD-25: synthetic interaction coverage for project review and decisions.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
const h = vi.hoisted(() => ({ values: [] as any[], index: 0, load: vi.fn(), send: vi.fn() }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"),
  useState: (initial: any) => { const i = h.index++; if (!(i in h.values)) h.values[i] = initial; return [h.values[i], (v: any) => { h.values[i] = typeof v === "function" ? v(h.values[i]) : v; }]; },
  useRef: (initial: any) => { const i = h.index++; if (!(i in h.values)) h.values[i] = {current: initial}; return h.values[i]; },
}));
vi.mock("../src/sync/review", () => ({loadPending: h.load, sendReviewDecision: h.send}));
import { ReviewScreen } from "../src/review/ReviewScreen";
import { ProjectPicker } from "../src/projects/ProjectPicker";
import { ShareConfirm } from "../src/share/ShareConfirm";
function find(n: any, pred: (e: ReactElement<any>) => boolean): any { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.map(x => find(x, pred)).find(Boolean); return pred(n) ? n : find(n.props?.children, pred); }
const render = () => { h.index = 0; return ReviewScreen({passphrase: "test"}); };
const tick = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const item = {id:"item", date:"2026-01-01", tx_type:"ورودی", text:"متن", status:"pending", attachment_names:[], amount: 1250, wizard_fields: {"بابت": "نمونه"}};
beforeEach(() => { h.values = []; h.load.mockReset(); h.send.mockReset(); });
it("loads the chosen project, opens its item, and submits edited approval", async () => {
 h.load.mockResolvedValue([item]); h.send.mockResolvedValue(undefined);
 find(render(), e => e.type === ProjectPicker).props.onChange({id:"12345678", name:"پروژه"}); await tick();
 let view = render(); expect(find(view, e => e.type === "strong" && e.props.children === "ورودی")).toBeTruthy();
 find(view, e => e.type === "button" && !!find(e.props.children, x => x.type === "strong" && x.props.children === "ورودی")).props.onClick();
 view = render(); const dialog = find(view, e => e.type === ShareConfirm); expect(dialog.props.draft.entry.receipt_text).toBe("متن"); expect(dialog.props.draft.entry.amount).toBe("1250"); expect(dialog.props.draft.entry.wizard_fields).toEqual({"بابت":"نمونه"});
 await dialog.props.onDecision({tx_type:"ورودی", receipt_text:"ویرایش"}, "approve");
 expect(h.send).toHaveBeenCalledWith("12345678", "test", "item", "approve", {tx_type:"ورودی", receipt_text:"ویرایش"});
 expect(find(render(), e => e.type === ShareConfirm)).toBeFalsy();
});
it("keeps the editor and its error available after a rejected send", async () => {
 h.load.mockResolvedValue([item]); h.send.mockRejectedValue(new Error("offline"));
 find(render(), e => e.type === ProjectPicker).props.onChange({id:"12345678",name:"پروژه"}); await tick();
 find(render(), e => e.type === "button" && !!find(e.props.children, x => x.type === "strong" && x.props.children === "ورودی")).props.onClick();
 await find(render(), e => e.type === ShareConfirm).props.onDecision({tx_type:"ورودی",receipt_text:"ویرایش"}, "reject");
 expect(find(render(), e => e.type === ShareConfirm).props.error).toContain("ارسال تصمیم انجام نشد");
});
it("ignores a delayed response after the project is cleared", async () => {
 let resolve!: (value: any) => void; h.load.mockReturnValue(new Promise(r => { resolve = r; }));
 find(render(), e => e.type === ProjectPicker).props.onChange({id:"12345678",name:"پروژه"});
 find(render(), e => e.type === ProjectPicker).props.onChange(null); resolve([item]); await tick();
 expect(find(render(), e => e.type === "strong" && e.props.children === "ورودی")).toBeFalsy();
 expect(find(render(), e => e.props?.role === "status").props.children).toBe("پروژه را انتخاب کنید.");
});
