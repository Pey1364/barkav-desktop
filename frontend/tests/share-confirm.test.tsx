// FD-07s: interaction checks with synthetic drafts and isolated hook state.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
const h = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"), useId: () => "project", useEffect: (effect: () => unknown) => { effect(); }, useState: (initial: unknown) => { const i = h.index++; if (!(i in h.values)) h.values[i] = typeof initial === "function" ? (initial as () => unknown)() : initial; return [h.values[i], (value: unknown) => { h.values[i] = value; }]; } }));
import { ShareConfirm } from "../src/share/ShareConfirm";
import { ProjectPicker } from "../src/projects/ProjectPicker";
import { DocumentsList } from "../src/documents/DocumentsList";
function find(n: any, pred: (e: ReactElement<any>) => boolean): any { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.map(x => find(x, pred)).find(Boolean); return pred(n) ? n : find(n.props?.children, pred); }
beforeEach(() => { h.values = []; h.index = 0; const data = new Map<string,string>(); vi.stubGlobal("localStorage", {getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k,v)}); });
it("edits the caption, cancels and sends the selected project", () => {
 const onCancel = vi.fn(), onSend = vi.fn();
 const draft = { id: "test", mode: "quick" as const, caption: "متن", photos: [], files: [new File(["pdf"], "test.pdf", {type:"application/pdf"})], source: "share" as const };
 const render = () => { h.index = 0; return ShareConfirm({draft, passphrase:null, busy:false, onCancel, onSend}); };
 let v = render();
 expect(find(v, e => e.type === "textarea").props.value).toBe("متن");
 expect(find(v, e => e.type === "p" && Array.isArray(e.props.children) && e.props.children.includes("test.pdf"))).toBeTruthy();
 find(v, e => e.type === "button" && e.props.children === "انصراف").props.onClick(); expect(onCancel).toHaveBeenCalledOnce();
 find(v, e => e.type === ProjectPicker).props.onChange({id:"p2", name:"پروژه"});
 find(v, e => e.type === "textarea").props.onChange({target:{value:"شرح تازه"}});
 v = render(); find(v, e => e.type === "button" && e.props.children === "ارسال").props.onClick();
 expect(onSend).toHaveBeenCalledWith(expect.objectContaining({projectId:"p2", projectName:"پروژه", source:"share", caption:"شرح تازه"}));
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
