// FD-37: synthetic tests for the data-entry list, the registered list and the profile panel.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ values: [] as any[], index: 0, loadEntries: vi.fn() }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"),
  useState: (initial: any) => { const i = h.index++; if (!(i in h.values)) h.values[i] = initial; return [h.values[i], (v: any) => { h.values[i] = typeof v === "function" ? v(h.values[i]) : v; }]; },
}));
vi.mock("../src/sync/entries", async () => ({ ...await vi.importActual<typeof import("../src/sync/entries")>("../src/sync/entries"), loadEntries: h.loadEntries }));
vi.mock("../src/native/camera", () => ({ isNativeApp: () => false }));
import { EntriesList, sortEntries } from "../src/documents/EntriesList";
import { ProfilePanel } from "../src/profile/ProfilePanel";
import type { EntryRow } from "../src/data/localRows";
import { find, findAll, tick } from "./helpers";

const row = (over: Partial<EntryRow>): EntryRow => ({ id: "a", row_number: 1, status: "review", status_color: "#b26a00", date: "1405/01/01", tx_type: "هزینه ساخت", sub_type: "", amount: "100", description: "شرح", phase: "", subphase: "", party: "", source: "field", fields: {}, origin: "feed", ...over });
const rows = [row({ id: "a" }), row({ id: "b", status: "approved", row_number: 2 }), row({ id: "c", status: "rejected", row_number: 3 }), row({ id: "d", status: "hidden", row_number: 4 })];
const project = { id: "12345678", name: "پروژه" };
function props(mode: "data" | "registered", over: Record<string, any> = {}) {
  return { mode, passphrase: "synthetic passphrase", project, onProject: vi.fn(), rows, loadedAt: undefined, busy: false, onLoaded: vi.fn(), onWizard: vi.fn(), onEdit: vi.fn(), onToReview: vi.fn(), ...over };
}
const render = (p: ReturnType<typeof props>) => { h.index = 0; return EntriesList(p); };
const titles = (view: any) => findAll(view, n => n.type === "strong").map(n => n.props.children.join(""));
beforeEach(() => { h.values = []; h.index = 0; h.loadEntries.mockReset(); });

it("lists only review rows without status chips", () => {
  const p = props("data");
  expect(findAll(render(p), n => n.props?.role === "radio")).toHaveLength(0);
  expect(titles(render(p))).toHaveLength(1);
});

it("the registered list shows only approved, rejected and hidden rows", () => {
  const p = props("registered");
  expect(titles(render(p))).toHaveLength(3);
  const select = find(render(p), n => n.props?.["aria-label"] === "دسته‌بندی");
  expect(select.props.children.map((c: any) => c.props.children.join(""))).toEqual(["همه (۳)", "تأییدشده (۱)", "ردشده (۱)", "پنهان‌شده (۱)"]);
  select.props.onChange({ target: { value: "rejected" } });
  expect(titles(render(p))).toHaveLength(1);
});

it("ticks rows and offers the wizard for one review row", () => {
  const p = props("data");
  find(render(p), n => n.props?.["aria-label"] === "انتخاب همه").props.onChange();
  expect(h.values.find(v => Array.isArray(v) && v.length === 1)).toBeTruthy();
  h.values = []; 
  find(render(p), n => n.props?.["aria-label"] === "انتخاب ردیف ۱").props.onChange();
  const wizard = find(render(p), n => n.type === "button" && n.props.children === "شروع ویزارد ثبت");
  expect(wizard.props.disabled).toBe(false);
  wizard.props.onClick();
  expect(p.onWizard).toHaveBeenCalledWith(rows[0]);
});

it("registered rows offer edit and add-to-review for the ticked rows", () => {
  const p = props("registered");
  find(render(p), n => n.props?.["aria-label"] === "انتخاب ردیف ۲").props.onChange();
  find(render(p), n => n.props?.["aria-label"] === "انتخاب ردیف ۳").props.onChange();
  const toReview = find(render(p), n => n.type === "button" && n.props.children === "افزودن به در دست بررسی");
  expect(toReview.props["aria-description"]).toBeTruthy();
  toReview.props.onClick();
  expect(p.onToReview).toHaveBeenCalledWith([rows[1], rows[2]]);
  expect(find(render(props("registered")), n => n.type === "button" && n.props.children === "ویرایش")).toBeUndefined();
});

it("loads the project's entries file from Drive and passes the rows up", async () => {
  const p = props("data");
  h.loadEntries.mockResolvedValue({ rows: [row({ id: "z" })] });
  find(render(p), n => n.type === "button" && n.props.children === "بارگذاری تراکنش‌ها").props.onClick();
  find(render(p), n => n.type === "button" && n.props.children === "افزودن").props.onClick();
  await tick();
  expect(h.loadEntries).toHaveBeenCalledWith("12345678", "synthetic passphrase");
  expect(p.onLoaded).toHaveBeenCalledWith("12345678", [expect.objectContaining({ id: "z" })]);
});

it("sorts dates, exact amounts and registration order without mutating rows", () => {
  const items = [row({id: "a", row_number: 2, date: "۱۴۰۵/۰۲/۰۱", amount: "۹۹۹۹۹۹۹۹۹۹۹۹۹۹۹۹۹", received_at: "2026-02-01"}), row({id: "b", row_number: 1, date: "1405/01/01", amount: "10", created_at: "2026-01-01"}), row({id: "c", row_number: 3, amount: ""})];
  expect(sortEntries(items, "row").map(r => r.id)).toEqual(["b", "a", "c"]);
  expect(sortEntries(items.slice(0, 2), "date").map(r => r.id)).toEqual(["b", "a"]);
  expect(sortEntries(items.slice(0, 2), "created").map(r => r.id)).toEqual(["b", "a"]);
  expect(sortEntries(items, "amountDesc").map(r => r.id)).toEqual(["a", "b", "c"]);
  expect(sortEntries(items, "amountAsc").map(r => r.id)).toEqual(["b", "a", "c"]);
  expect(items.map(r => r.id)).toEqual(["a", "b", "c"]);
});

it("opens and cancels the source dialog and exposes the sort options", () => {
  const p = props("data");
  expect(find(render(p), n => n.props?.children === "انتخاب فایل JSON")).toBeUndefined();
  const sort = find(render(p), n => n.props?.["aria-label"] === "ترتیب نمایش");
  expect(sort.props.children.map((c: any) => c.props.children)).toEqual(["بر اساس تاریخ تراکنش", "تاریخ ثبت", "شمارهٔ ردیف", "هزینه از زیاد به کم", "هزینه از کم به زیاد"]);
  find(render(p), n => n.props?.children === "بارگذاری تراکنش‌ها").props.onClick();
  expect(find(render(p), n => n.props?.["aria-label"] === "افزودن تراکنش‌ها")).toBeTruthy();
  expect(find(render(p), n => n.props?.id === "entries-source").props.children.map((c: any) => c.props.children)).toEqual(["فضای ابری", "فایل گوشی"]);
  find(render(p), n => n.props?.children === "انصراف").props.onClick();
  expect(find(render(p), n => n.props?.role === "dialog")).toBeUndefined();
});

it("opens the JSON picker only after confirming the file source", () => {
  const click = vi.fn();
  vi.stubGlobal("document", { getElementById: vi.fn(() => ({ click })) });
  const p = props("data");
  find(render(p), n => n.props?.children === "بارگذاری تراکنش‌ها").props.onClick();
  find(render(p), n => n.props?.id === "entries-source").props.onChange({ target: { value: "file" } });
  expect(click).not.toHaveBeenCalled();
  find(render(p), n => n.props?.children === "افزودن").props.onClick();
  expect(click).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});

it("remembers sorting separately for both tabs", () => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) });
  find(render(props("data")), n => n.props?.["aria-label"] === "ترتیب نمایش").props.onChange({ target: { value: "date" } });
  h.values = [];
  find(render(props("registered")), n => n.props?.["aria-label"] === "ترتیب نمایش").props.onChange({ target: { value: "amountDesc" } });
  h.values = [];
  expect(find(render(props("data")), n => n.props?.["aria-label"] === "ترتیب نمایش").props.value).toBe("date");
  h.values = [];
  expect(find(render(props("registered")), n => n.props?.["aria-label"] === "ترتیب نمایش").props.value).toBe("amountDesc");
  vi.unstubAllGlobals();
});

it("imports a local entries file of the same format", async () => {
  const p = props("data");
  const feed = { version: 1, project_id: "12345678", project_name: "پروژه", exported_at: "2026-01-01T00:00:00Z", rows: [{ ...row({ id: "file1" }), origin: undefined }] };
  const bytes = new TextEncoder().encode(JSON.stringify(feed));
  const file = { arrayBuffer: async () => bytes.buffer } as unknown as File;
  const input = find(render(p), n => n.type === "input" && n.props.type === "file");
  input.props.onChange({ target: { files: [file], value: "x" } });
  await tick();
  expect(p.onLoaded).toHaveBeenCalledWith("12345678", [expect.objectContaining({ id: "file1" })]);
  expect(find(render(p), n => n.type === "small" && String(n.props.children).includes("هنوز"))).toBeTruthy();
  expect(find(render(props("data", { loadedAt: "۱۴۰۵" })), n => n.type === "small" && String(n.props.children).includes("آخرین بارگذاری"))).toBeTruthy();
});

const panel = (over: Record<string, any> = {}) => ProfilePanel({ profile: { email: "a@example.com", name: "نام" }, passphrase: "synthetic passphrase", connected: true, theme: "light", busy: false, onTheme: vi.fn(), onSaveProfile: vi.fn(), onSavePassphrase: vi.fn(), onSignIn: vi.fn(), onRefresh: vi.fn(), onForgetPassphrase: vi.fn(), onExitApp: vi.fn(), onSignOut: vi.fn(), onClose: vi.fn(), ...over });

it("profile panel: theme switch, close app, sign out, masked passphrase and hints on every button", () => {
  const onTheme = vi.fn(), onExitApp = vi.fn(), onSignOut = vi.fn();
  h.index = 0; const view = panel({ onTheme, onExitApp, onSignOut });
  const sw = find(view, n => n.props?.role === "switch");
  expect(sw.props["aria-checked"]).toBe(false);
  sw.props.onClick();
  expect(onTheme).toHaveBeenCalledWith("dark");
  h.index = 0; panel({ theme: "dark", onTheme }); 
  find(view, n => n.type === "button" && n.props.children === "بستن برنامه").props.onClick();
  expect(onExitApp).toHaveBeenCalled();
  find(view, n => n.type === "button" && n.props.children === "خروج از حساب").props.onClick();
  expect(onSignOut).toHaveBeenCalled();
  const pass = find(view, n => n.type === "input" && n.props.id === "profile-pass");
  expect(pass.props.type).toBe("password");
  expect(find(view, n => n.type === "input" && n.props.id === "profile-email").props.value).toBe("a@example.com");
  for (const button of findAll(view, n => n.type === "button")) expect(button.props["aria-description"], String(button.props.children)).toBeTruthy();
});

it("profile panel: changing the passphrase is only offered for a different value and calls the save", () => {
  const onSavePassphrase = vi.fn();
  h.index = 0; let view = panel({ onSavePassphrase });
  expect(find(view, n => n.type === "button" && n.props.children === "تغییر عبارت عبور").props.disabled).toBe(true);
  find(view, n => n.type === "input" && n.props.id === "profile-pass").props.onChange({ target: { value: "another synthetic" } });
  h.index = 0; view = panel({ onSavePassphrase });
  const save = find(view, n => n.type === "button" && n.props.children === "تغییر عبارت عبور");
  expect(save.props.disabled).toBe(false);
  save.props.onClick();
  expect(onSavePassphrase).toHaveBeenCalledWith("another synthetic");
});
