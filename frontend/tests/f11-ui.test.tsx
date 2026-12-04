// FD-37: synthetic tests for the data-entry list, the registered list and the profile panel.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ values: [] as any[], index: 0, loadEntries: vi.fn() }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"),
  useState: (initial: any) => { const i = h.index++; if (!(i in h.values)) h.values[i] = initial; return [h.values[i], (v: any) => { h.values[i] = typeof v === "function" ? v(h.values[i]) : v; }]; },
}));
vi.mock("../src/sync/entries", async () => ({ ...await vi.importActual<typeof import("../src/sync/entries")>("../src/sync/entries"), loadEntries: h.loadEntries }));
vi.mock("../src/native/camera", () => ({ isNativeApp: () => false }));
import { EntriesList } from "../src/documents/EntriesList";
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

it("lists data-entry rows with the five status chips and filters by status", () => {
  const p = props("data");
  const chips = findAll(render(p), n => n.props?.role === "radio");
  expect(chips.map(c => c.props.children[0])).toEqual(["همه", "تأییدشده", "در دست بررسی", "ردشده", "پنهان‌شده"]);
  expect(titles(render(p))).toHaveLength(4);
  chips[2].props.onClick();
  expect(titles(render(p))).toHaveLength(1);
});

it("the registered list shows only approved, rejected and hidden rows", () => {
  const p = props("registered");
  expect(titles(render(p))).toHaveLength(3);
  const chips = findAll(render(p), n => n.props?.role === "radio");
  expect(chips.map(c => c.props.children[0])).toEqual(["همه", "تأییدشده", "ردشده", "پنهان‌شده"]);
});

it("ticks rows and offers the wizard for one review row", () => {
  const p = props("data");
  find(render(p), n => n.props?.["aria-label"] === "انتخاب همه").props.onChange();
  expect(h.values.find(v => Array.isArray(v) && v.length === 4)).toBeTruthy();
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
  await tick();
  expect(h.loadEntries).toHaveBeenCalledWith("12345678", "synthetic passphrase");
  expect(p.onLoaded).toHaveBeenCalledWith("12345678", [expect.objectContaining({ id: "z" })]);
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
