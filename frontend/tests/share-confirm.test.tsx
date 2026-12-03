// FD-07s: interaction checks with synthetic drafts and isolated hook state.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
const h = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"), useId: () => "project", useEffect: (effect: () => unknown) => { effect(); }, useState: (initial: unknown) => { const i = h.index++; if (!(i in h.values)) h.values[i] = typeof initial === "function" ? (initial as () => unknown)() : initial; return [h.values[i], (value: unknown) => { h.values[i] = value; }]; } }));
import { TRANSACTION_TITLES } from "../src/data/taxonomy";
import { ShareConfirm, needsPhase } from "../src/share/ShareConfirm";
import { ProjectPicker } from "../src/projects/ProjectPicker";
import { DocumentsList } from "../src/documents/DocumentsList";
function find(n: any, pred: (e: ReactElement<any>) => boolean): any { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.map(x => find(x, pred)).find(Boolean); return pred(n) ? n : find(n.props?.children, pred); }
beforeEach(() => { h.values = []; h.index = 0; const data = new Map<string,string>(); vi.stubGlobal("localStorage", {getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k,v)}); });
it.each(TRANSACTION_TITLES)("requires receipt text and branches for %s", type => {
 const onSend = vi.fn();
 const draft = { id: "test", mode: "quick" as const, caption: "", photos: [], source: "share" as const };
 const render = () => { h.index = 0; return ShareConfirm({draft, passphrase:null, busy:false, onCancel:vi.fn(), onSend}); };
 let v = render();
 find(v, e => e.type === ProjectPicker).props.onChange({id:"12345678", name:"project"});
 find(v, e => e.type === "button" && e.props.children === type).props.onClick();
 v = render(); find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick();
 v = render();
 if (needsPhase(type)) { expect(find(v, e => e.props?.id === "entry-phase")).toBeTruthy(); find(v, e => e.props?.id === "entry-phase").props.onChange({target:{value:"phase"}}); find(v, e => e.props?.id === "entry-subphase").props.onChange({target:{value:"subphase"}}); v = render(); find(v, e => e.type === "button" && e.props.children === "\u0628\u0639\u062f\u06cc").props.onClick(); v = render(); }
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
 expect(onChange).toHaveBeenCalledWith({id:"87654321", name:"ب"});
 expect(find(view, e => e.type === "option").props.children).toBe("ب (87654321)");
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
 find(view, e => e.type === "button" && e.props.children === "افزودن پروژه").props.onClick();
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
 expect(find(view, e => e.props?.id === "entry-subphase").props.value).toBe("old sub");
});
