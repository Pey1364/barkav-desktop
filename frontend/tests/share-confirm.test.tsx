// FD-07s: interaction checks with synthetic drafts and isolated hook state.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
const h = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"), useId: () => "project", useEffect: (effect: () => unknown) => { effect(); }, useState: (initial: unknown) => { const i = h.index++; if (!(i in h.values)) h.values[i] = typeof initial === "function" ? (initial as () => unknown)() : initial; return [h.values[i], (value: unknown) => { h.values[i] = value; }]; } }));
import { TRANSACTION_TITLES } from "../src/data/taxonomy";
import { ShareConfirm, needsPhase } from "../src/share/ShareConfirm";
import { ProjectPicker } from "../src/projects/ProjectPicker";
import { DocumentsList } from "../src/documents/DocumentsList";
import { DailyReportSheet } from "../src/capture/DailyReportSheet";
it("explains optional subphase and allows proceeding without it", () => {
 const draft = { id: "test", mode: "quick" as const, caption: "متن", photos: [], entry: {tx_type:"هزینه ساخت", receipt_text:"متن"} };
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678", name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn()}); };
 let view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); expect(find(view, e => e.props?.id === "entry-subphase").props["aria-description"]).toContain("نیاز");
 find(view, e => e.props?.id === "entry-phase").props.onChange({target:{value:"01"}});
 view = render(); const next = find(view, e => e.type === "button" && e.props.children === "بعدی"); expect(next.props.disabled).toBe(false); next.props.onClick();
 view = render(); expect(find(view, e => e.props?.id === "receipt-text")).toBeTruthy();
});
function find(n: any, pred: (e: ReactElement<any>) => boolean): any { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.map(x => find(x, pred)).find(Boolean); return pred(n) ? n : find(n.props?.children, pred); }
beforeEach(() => { h.values = []; h.index = 0; const data = new Map<string,string>(); vi.stubGlobal("localStorage", {getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k,v)}); });
it("shows the decision fields before approval", () => {
 const draft = { id: "test", mode: "quick" as const, caption: "رسید", photos: [], entry: {tx_type: "خروجی", sub_type: "سایر", receipt_text: "رسید", date: "۱۴۰۵/۰۱/۰۱", amount: "۱۰۰", wizard_fields: {"گیرنده": "نمونه"}} };
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678", name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision:vi.fn()}); };
 let view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render();
 for (const text of ["نوع تراکنش: سایر", "تاریخ: ۱۴۰۵/۰۱/۰۱", "مبلغ: ۱۰۰", "گیرنده: نمونه"]) expect(find(view, e => e.type === "p" && Array.isArray(e.props.children) && e.props.children.join("") === text)).toBeTruthy();
});
it("keeps wizard navigation hints readable", () => {
 const draft = { id: "test", mode: "quick" as const, caption: "متن", photos: [], entry: {tx_type: "ورودی", receipt_text: "متن"} };
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678", name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn()}); };
 let view = render();
 expect(find(view, e => e.type === "button" && e.props.children === "بعدی").props.title).toBe("ادامه به مرحله بعد");
 find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); expect(find(view, e => e.type === "button" && e.props.children === "قبلی").props.title).toBe("بازگشت به مرحله قبل");
 find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); expect(find(view, e => e.type === "button" && e.props.children === "ارسال برای بررسی").props.title).toBe("ارسال سند برای بررسی");
});
it("provides visible guidance and accessible hints for daily report choices", () => {
 const view = DailyReportSheet({busy:false, onClose:vi.fn(), onSave:vi.fn()});
 expect(find(view, e => e.type === "small" && e.props.children === "وضعیت آب‌وهوای امروز را انتخاب کنید.")).toBeTruthy();
 expect(find(view, e => e.props?.role === "radio").props["aria-description"]).toBeTruthy();
 expect(find(view, e => e.props?.className === "btn-primary").props.title).toBeTruthy();
});
it("keeps the subtype when the selected transaction title is tapped again", () => {
 const draft = { id: "test", mode: "quick" as const, caption: "متن", photos: [], entry: {tx_type: "یادداشت", sub_type: "فاکتور", receipt_text: "متن"} };
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678", name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn()}); };
 let view = render();
 find(view, e => e.type === "button" && e.props.children === "یادداشت").props.onClick();
 view = render(); expect(find(view, e => e.props?.id === "entry-subtype").props.value).toBe("فاکتور");
 find(view, e => e.type === "button" && e.props.children === "ورودی").props.onClick();
 view = render(); expect(find(view, e => e.props?.id === "entry-subtype").props.value).toBe("");
});
it.each(TRANSACTION_TITLES)("requires receipt text and branches for %s", type => {
 const onSend = vi.fn();
 const draft = { id: "test", mode: "quick" as const, caption: "", photos: [], source: "share" as const };
 const render = () => { h.index = 0; return ShareConfirm({draft, passphrase:null, busy:false, onCancel:vi.fn(), onSend}); };
 let v = render();
 find(v, e => e.type === ProjectPicker).props.onChange({id:"12345678", name:"project"});
 find(v, e => e.type === "button" && e.props.children === type).props.onClick();
 v = render(); find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick();
 v = render();
 if (needsPhase(type)) { expect(find(v, e => e.props?.id === "entry-phase")).toBeTruthy(); find(v, e => e.props?.id === "entry-phase").props.onChange({target:{value:"01"}});  v = render(); find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick(); v = render(); }
 else expect(find(v, e => e.props?.id === "entry-phase")).toBeFalsy();
 expect(find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.disabled).toBe(true);
 find(v, e => e.type === "textarea").props.onChange({target:{value:"receipt"}});
 v = render(); find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick();
 v = render(); find(v, e => e.type === "button" && e.props.children === "\u0627\u0631\u0633\u0627\u0644 \u0628\u0631\u0627\u06cc \u0628\u0631\u0631\u0633\u06cc").props.onClick();
 expect(onSend).toHaveBeenCalledWith(expect.objectContaining({projectId:"12345678", entry:expect.objectContaining({tx_type:type, receipt_text:"receipt"})}));
});

it("shows the individual queue state in the document list", () => {
 const base = {id:"a", caption:"متن", receivedAt:"2026-01-01T00:00:00Z", mode:"quick" as const, status:"pending" as const, photos:0};
 const props = {sample:false, busy:false, onEdit:vi.fn(), onDelete:vi.fn(), onDecide:vi.fn()};
 h.index = 0;
 const view = DocumentsList({...props, items:[{...base, queueStatus:"waiting"}, {...base, id:"b", queueStatus:"retry"}]});
 expect(find(view, e => e.type === "small" && e.props.children === "در صف ارسال")).toBeTruthy();
 expect(find(view, e => e.type === "small" && e.props.children === "ارسال نشد، دوباره تلاش می‌شود")).toBeTruthy();
});

it("preselects the most recently used project", () => {
 localStorage.setItem("barkav.field.projects.v1", JSON.stringify({version:1, updated_at:"now", projects:[{id:"12345678",name:"الف"},{id:"87654321",name:"ب"}]}));
 localStorage.setItem("barkav.field.recentProjects.v1", JSON.stringify(["87654321", "12345678"]));
 const onChange = vi.fn();
 const view = ProjectPicker({passphrase:null, value:null, onChange});
 expect(find(view, e => e.type === "small" && typeof e.props.children === "string" && e.props.children.includes("پروژهٔ مربوط"))).toBeTruthy();
 expect(find(view, e => e.type === "select").props["aria-description"]).toBeTruthy();
 expect(find(view, e => e.type === "button" && e.props["aria-label"] === "افزودن پروژه").props.title).toBe("افزودن پروژه");
 expect(onChange).toHaveBeenCalledWith({id:"87654321", name:"ب"});
 expect(find(view, e => e.type === "option").props.children).toBe("ب (87654321)");
 find(view, e => e.type === "select").props.onChange({target:{value:"12345678"}});
 expect(onChange).toHaveBeenLastCalledWith({id:"12345678", name:"الف"});
});

it("keeps legacy named projects selectable", () => {
 localStorage.setItem("barkav.field.recentProjects.v1", JSON.stringify(["name:قبلی"]));
 const onChange = vi.fn();
 const view = ProjectPicker({passphrase:null, value:null, onChange});
 expect(onChange).toHaveBeenCalledWith({id:"name:قبلی",name:"قبلی"});
 expect(find(view, e => e.type === "option").props.children).toBe("قبلی");
});

it("adds a coded project through the picker and removes it", () => {
 const onChange = vi.fn();
 let selected: {id:string; name:string} | null = null;
 const change = (p: typeof selected) => { selected = p; onChange(p); };
 const render = () => { h.index = 0; return ProjectPicker({passphrase:null, value:selected, onChange:change}); };
 let view = render();
 find(view, e => e.type === "button" && e.props["aria-label"] === "افزودن پروژه").props.onClick();
 view = render();
 find(view, e => e.type === "button" && e.props.children === "ذخیرهٔ پروژه").props.onClick();
 view = render();
 expect(find(view, e => e.props?.role === "alert").props.children).toBe("نام پروژه را وارد کنید.");
 const inputs = find(view, e => e.type === "input" && e.props.id.endsWith("-name"));
 inputs.props.onChange({target:{value:"نمونه"}});
 find(view, e => e.type === "input" && e.props.id.endsWith("-code")).props.onChange({target:{value:"۱۲۳۴۵۶۷۸"}});
 view = render();
 find(view, e => e.type === "button" && e.props.children === "ذخیرهٔ پروژه").props.onClick();
 expect(onChange).toHaveBeenLastCalledWith({id:"12345678", name:"نمونه"});
 view = render();
 expect(find(view, e => e.props?.role === "status").props.children).toBe("پروژهٔ «نمونه» انتخاب شد.");
 find(view, e => e.type === "button" && e.props.children === "حذف پروژهٔ دستی").props.onClick();
 expect(onChange).toHaveBeenLastCalledWith(null);
});


it("prefills and preserves review phases", () => {
 const project = {id:"12345678", name:"project", phases:[{id:"p1", name:"phase", subphases:[{id:"s1", name:"sub"}]}]};
 const draft = {id:"item", mode:"quick" as const, caption:"text", photos:[], entry:{tx_type:TRANSACTION_TITLES[0], phase_name:"phase", subphase_name:"sub", receipt_text:"text"}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:project, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn()}); };
 let view = render(); find(view, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick(); view = render();
 expect(find(view, e => e.props?.id === "entry-phase").props.value).toBe("p1");
 expect(find(view, e => e.props?.id === "entry-subphase").props.value).toBe("s1");
 h.values = []; draft.entry.phase_name = "old phase"; draft.entry.subphase_name = "old sub";
 view = render(); find(view, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick(); view = render();
 const phase = find(view, e => e.props?.id === "entry-phase");
 expect(phase.props.value).toBe("__existing__");
 expect(find(phase, e => e.type === "option" && e.props.children === "old phase")).toBeTruthy();
 expect(find(view, e => e.props?.id === "entry-subphase").props.value).toBe("__existing__");
});

it("allows continuing with a phase and no subphase", () => {
 const project = {id:"12345678", name:"نمونه", phases:[{id:"01", name:"فاز", subphases:[{id:"1", name:"زیر فاز"}]}]};
 const draft = {id:"item", mode:"quick" as const, caption:"متن", photos:[], entry:{tx_type:"هزینه ساخت", receipt_text:"متن"}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:project, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn()}); };
 let v = render(); find(v, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 v = render(); find(v, e => e.props?.id === "entry-phase").props.onChange({target:{value:"01"}});
 v = render(); expect(find(v, e => e.type === "button" && e.props.children === "بعدی").props.disabled).toBe(false);
});

it("offers canonical phases as selects when project metadata lacks phases", () => {
 const draft = {id:"item", mode:"quick" as const, caption:"text", photos:[], entry:{tx_type:TRANSACTION_TITLES[0], receipt_text:"text"}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678",name:"project"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn()}); };
 let v=render(); find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick(); v=render();
 const phase=find(v, e => e.props?.id === "entry-phase");
 expect(phase.type).toBe("select");
 expect(phase.props.children[2]).toHaveLength(32);
 expect(find(v, e => e.props?.id === "entry-subphase").type).toBe("select");
});

it("preserves and edits the pending date in the decision", () => {
 const onDecision = vi.fn();
 const draft = {id:"item", mode:"quick" as const, caption:"text", photos:[], entry:{date:"1405/09/01", tx_type:"ورودی", receipt_text:"text"}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678",name:"project"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision}); };
 let view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); expect(find(view, e => e.props?.id === "review-date").props.value).toBe("1405/09/01");
 find(view, e => e.props?.id === "review-date").props.onChange({target:{value:"1405/09/02"}});
 view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); find(view, e => e.type === "button" && e.props.children === "تأیید").props.onClick();
 expect(onDecision).toHaveBeenCalledWith(expect.objectContaining({date:"1405/09/02"}), "approve");
});

it("allows rejecting a review item with an empty receipt text", () => {
 const decide = vi.fn();
 const draft = {id:"item", mode:"quick" as const, caption:"", photos:[], entry:{tx_type:"ورودی", receipt_text:""}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678",name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision:decide}); };
 let v = render(); find(v, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 v = render(); const next = find(v, e => e.type === "button" && e.props.children === "بعدی");
 expect(next.props.disabled).toBe(false); next.props.onClick();
 v = render(); expect(find(v, e => e.type === "button" && e.props.children === "تأیید").props.disabled).toBe(true);
 const reject = find(v, e => e.type === "button" && e.props.children === "رد");
 expect(reject.props.disabled).toBe(false); reject.props.onClick();
 expect(decide).toHaveBeenCalledWith(expect.objectContaining({receipt_text:""}), "reject");
});

it("preserves and edits note fields in a review decision", () => {
 const onDecision = vi.fn();
 const draft = {id:"item", mode:"quick" as const, caption:"متن", photos:[], entry:{tx_type:"یادداشت", sub_type:"فاکتور", receipt_text:"متن", phase_id:"01", phase_name:"فاز", wizard_fields:{"شرح فاکتور":"قبلی"}}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678",name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision}); };
 let v=render(); find(v,e=>e.type === "button" && e.props.children === "بعدی").props.onClick();
 v=render(); find(v,e=>e.type === "button" && e.props.children === "بعدی").props.onClick();
 v=render(); const field=find(v,e=>e.props?.id === "review-field-شرح فاکتور"); expect(field.props.value).toBe("قبلی");
 field.props.onChange({target:{value:"جدید"}}); v=render(); find(v,e=>e.type === "button" && e.props.children === "بعدی").props.onClick();
 v=render(); find(v,e=>e.type === "button" && e.props.children === "تأیید").props.onClick();
 expect(onDecision).toHaveBeenCalledWith(expect.objectContaining({wizard_fields:{"شرح فاکتور":"جدید"}}), "approve");
});

it("preserves edited loan details in the review decision", () => {
 const onDecision = vi.fn();
 const draft = {id:"item", mode:"quick" as const, caption:"متن", photos:[], entry:{tx_type:"ورودی", sub_type:"تسهیلات", receipt_text:"متن", wizard_fields:{"نام بانک":"قبلی"}}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678",name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision}); };
 let v = render();
 expect(find(v, e => e.type === "button" && e.props.children === "ورودی").props.title).toBe("انتخاب ورودی");
 find(v, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 v = render(); const bank = find(v, e => e.props?.id === "review-field-نام بانک");
 expect(bank.props.value).toBe("قبلی"); bank.props.onChange({target:{value:"جدید"}});
 v = render(); expect(find(v, e => e.props?.id === "review-field-تعداد اقساط")).toBeTruthy();
 find(v, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 v = render(); find(v, e => e.type === "button" && e.props.children === "تأیید").props.onClick();
 expect(onDecision).toHaveBeenCalledWith(expect.objectContaining({wizard_fields:{"نام بانک":"جدید"}}), "approve");
});

it("keeps invoice date synchronized with the shared review date", () => {
 const onDecision = vi.fn();
 const draft = {id:"item", mode:"quick" as const, caption:"متن", photos:[], entry:{date:"1405/01/01", tx_type:"یادداشت", sub_type:"فاکتور", receipt_text:"متن", phase_id:"01", phase_name:"فاز"}};
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678",name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision}); };
 let v=render(); find(v,e=>e.type === "button" && e.props.children === "بعدی").props.onClick();
 v=render(); find(v,e=>e.type === "button" && e.props.children === "بعدی").props.onClick();
 v=render(); expect(find(v,e=>e.props?.id === "review-field-تاریخ فاکتور").props.value).toBe("1405/01/01");
 find(v,e=>e.props?.id === "review-field-تاریخ فاکتور").props.onChange({target:{value:"1405/02/02"}});
 v=render(); expect(find(v,e=>e.props?.id === "review-date").props.value).toBe("1405/02/02");
 find(v,e=>e.type === "button" && e.props.children === "بعدی").props.onClick();
 v=render(); find(v,e=>e.type === "button" && e.props.children === "تأیید").props.onClick();
 expect(onDecision).toHaveBeenCalledWith(expect.objectContaining({date:"1405/02/02",wizard_fields:{"تاریخ فاکتور":"1405/02/02"}}),"approve");
});


it.each([["هزینه ساخت", "نقدی", "مبلغ فاکتور"], ["حقوق مدیر پروژه", "نقدی", "صاحب حساب"], ["خرید زمین", "خرید زمین", "فروشنده زمین"]])("preserves review field for %s / %s", (type, subtype, label) => {
 const decide = vi.fn();
 const draft = { id: "test", mode: "quick" as const, caption: "متن", photos: [], entry: {tx_type:type, sub_type:subtype, receipt_text:"متن"} };
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678", name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision:decide}); };
 let view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render();
 if (needsPhase(type)) { find(view, e => e.props?.id === "entry-phase").props.onChange({target:{value:"01"}}); view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick(); view = render(); }
 find(view, e => e.props?.id === `review-field-${label}`).props.onChange({target:{value:"آزمایشی"}});
 view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); find(view, e => e.type === "button" && e.props.children === "تأیید").props.onClick();
 expect(decide).toHaveBeenCalledWith(expect.objectContaining({wizard_fields: expect.objectContaining({[label]:"آزمایشی"})}), "approve");
});


it.each([["هزینه ساخت", "چک", "شماره چک"], ["ورودی", "فروش", "واحد فروخته‌شده"], ["ورودی", "شرکا/قرض", "مدت قرض (روز)"], ["ورودی", "ورودی از پروژه دیگر", "نام پروژه"], ["ورودی", "سایر", "بابت"]])("keeps review answers for %s / %s", (type, subtype, label) => {
 const decide = vi.fn();
 const draft = { id: "test", mode: "quick" as const, caption: "متن", photos: [], entry: {tx_type:type, sub_type:subtype, receipt_text:"متن"} };
 const render = () => { h.index = 0; return ShareConfirm({draft, reviewProject:{id:"12345678", name:"نمونه"}, passphrase:null, busy:false, onCancel:vi.fn(), onSend:vi.fn(), onDecision:decide}); };
 let view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render();
 if (needsPhase(type)) { find(view, e => e.props?.id === "entry-phase").props.onChange({target:{value:"01"}}); view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick(); view = render(); }
 find(view, e => e.props?.id === `review-field-${label}`).props.onChange({target:{value:"آزمایشی"}});
 view = render(); find(view, e => e.type === "button" && e.props.children === "بعدی").props.onClick();
 view = render(); find(view, e => e.type === "button" && e.props.children === "تأیید").props.onClick();
 expect(decide).toHaveBeenCalledWith(expect.objectContaining({wizard_fields: expect.objectContaining({[label]:"آزمایشی"})}), "approve");
});
