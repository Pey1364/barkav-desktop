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
 localStorage.setItem("barkav.field.projects.v1", JSON.stringify({version:1, updated_at:"now", projects:[{id:"a",name:"???"},{id:"b",name:"?"}]}));
 localStorage.setItem("barkav.field.recentProjects.v1", JSON.stringify(["b", "a"]));
 const onChange = vi.fn();
 const view = ProjectPicker({passphrase:null, value:null, onChange});
 expect(onChange).toHaveBeenCalledWith({id:"b", name:"?"});
 expect(find(view, e => e.type === "option").props.children).toBe("?");
});

it("allows a new project name even when manual projects were used before", () => {
 localStorage.setItem("barkav.field.recentProjects.v1", JSON.stringify(["name:قبلی"]));
 const onChange = vi.fn();
 const view = ProjectPicker({passphrase:null, value:{id:"name:قبلی",name:"قبلی"}, onChange});
 find(view, e => e.type === "input").props.onChange({target:{value:"جدید"}});
 expect(onChange).toHaveBeenCalledWith({id:"name:جدید",name:"جدید"});
});
