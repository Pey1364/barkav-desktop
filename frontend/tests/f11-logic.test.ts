// FD-37: synthetic tests for back handling, selection, theme, profile, sign-out and local rows.
import { beforeEach, describe, expect, it, vi } from "vitest";

const app = vi.hoisted(() => ({ listener: undefined as undefined | (() => void), removed: vi.fn(), exitApp: vi.fn() }));
vi.mock("@capacitor/app", () => ({ App: {
  addListener: vi.fn(async (_name: string, cb: () => void) => { app.listener = cb; return { remove: app.removed }; }),
  exitApp: app.exitApp,
} }));
const gis = vi.hoisted(() => ({ forgetToken: vi.fn() }));
vi.mock("../src/drive/gis", () => ({ forgetToken: gis.forgetToken }));
const store = vi.hoisted(() => ({ clear: vi.fn(), save: vi.fn() }));
vi.mock("../src/settings/passphrase", () => ({ clearPassphrase: store.clear, savePassphrase: store.save }));
const box = vi.hoisted(() => ({ queue: [] as { clientId: string; bytes: Uint8Array }[] }));
vi.mock("../src/queue/outbox", () => ({
  queuedDocuments: async () => box.queue,
  replaceQueued: async (id: string, bytes: Uint8Array) => { box.queue = box.queue.map(x => x.clientId === id ? { ...x, bytes } : x); },
}));

import { closeApp, decideBack, DOUBLE_BACK_MS, registerBackButton } from "../src/native/backButton";
import { allSelected, toggleAll, toggleId } from "../src/lib/selection";
import { applyTheme, loadTheme, THEME_KEY } from "../src/settings/theme";
import { changePassphrase, loadProfile, saveProfile, signOut } from "../src/settings/profile";
import { itemToRow, reportToRow, rowsForProject, rowToItem, statusOfItem } from "../src/data/localRows";
import { open, seal } from "../src/crypto/envelope";
import type { FieldItem } from "../src/data/sample";

function fakeStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
}
beforeEach(() => {
  vi.stubGlobal("localStorage", fakeStorage());
  vi.stubGlobal("document", { documentElement: { dataset: {} } });
  app.removed.mockClear(); app.exitApp.mockReset(); gis.forgetToken.mockClear(); store.clear.mockClear(); store.save.mockClear();
});

describe("android back button", () => {
  const base = { overlayOpen: false, tab: "home", exitConfirmOpen: false, sinceLastBackMs: 5000 };
  it("closes the top screen first, then goes Home from any tab, then asks to exit on Home", () => {
    expect(decideBack({ ...base, overlayOpen: true, tab: "data" })).toBe("close-overlay");
    expect(decideBack({ ...base, tab: "data" })).toBe("go-home");
    expect(decideBack({ ...base, tab: "registered" })).toBe("go-home");
    expect(decideBack(base)).toBe("confirm-exit");
  });
  it("keeps the exit question on a quick double back and dismisses it on a slow back", () => {
    expect(decideBack({ ...base, exitConfirmOpen: true, sinceLastBackMs: DOUBLE_BACK_MS - 1 })).toBe("keep-exit-confirm");
    expect(decideBack({ ...base, exitConfirmOpen: true, sinceLastBackMs: DOUBLE_BACK_MS + 1 })).toBe("dismiss-exit-confirm");
  });
  it("listens through the App plugin and stops listening", async () => {
    const handler = vi.fn();
    const stop = registerBackButton(handler);
    await Promise.resolve(); await Promise.resolve();
    app.listener?.();
    expect(handler).toHaveBeenCalledTimes(1);
    stop();
    expect(app.removed).toHaveBeenCalled();
  });
  it("closes the app through the plugin and reports when it cannot", async () => {
    expect(await closeApp()).toBe(true);
    app.exitApp.mockRejectedValueOnce(new Error("web"));
    expect(await closeApp()).toBe(false);
  });
});

describe("selection", () => {
  it("toggles one id and all visible ids without touching hidden ones", () => {
    expect(toggleId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleAll(["x"], ["a", "b"])).toEqual(["x", "a", "b"]);
    expect(allSelected(["a", "b"], ["a", "b"])).toBe(true);
    expect(toggleAll(["x", "a", "b"], ["a", "b"])).toEqual(["x"]);
    expect(allSelected([], [])).toBe(false);
  });
});

describe("theme", () => {
  it("defaults to light, remembers the choice and applies it", () => {
    expect(loadTheme()).toBe("light");
    applyTheme("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect((document as any).documentElement.dataset.theme).toBe("dark");
    expect(loadTheme()).toBe("dark");
    applyTheme("light");
    expect(loadTheme()).toBe("light");
  });
});

describe("profile", () => {
  it("keeps the email and name locally and rejects a bad email", () => {
    expect(saveProfile({ email: " a@example.com ", name: " نام " })).toEqual({ email: "a@example.com", name: "نام" });
    expect(loadProfile()).toEqual({ email: "a@example.com", name: "نام" });
    expect(() => saveProfile({ email: "bad", name: "" })).toThrow();
  });
  it("re-seals queued documents with the new passphrase and stores it", async () => {
    box.queue = [{ clientId: "one", bytes: await seal({ kind: "document", id: "d1" }, "old synthetic") }, { clientId: "two", bytes: await seal({ id: "other" }, "unrelated synthetic") }];
    const untouched = box.queue[1].bytes;
    const result = await changePassphrase("old synthetic", " new synthetic ");
    expect(result.resealed).toBe(1);
    expect(store.save).toHaveBeenCalledWith("new synthetic");
    expect((await open(box.queue[0].bytes, "new synthetic")).id).toBe("d1");
    expect(box.queue[1].bytes).toBe(untouched);
    await expect(changePassphrase("old synthetic", "  ")).rejects.toThrow();
  }, 60000);
  it("signs out by forgetting the Google token and the passphrase", async () => {
    await signOut();
    expect(gis.forgetToken).toHaveBeenCalled();
    expect(store.clear).toHaveBeenCalled();
  });
});

describe("data-entry rows", () => {
  const item = (over: Partial<FieldItem>): FieldItem => ({ id: "i1", caption: "شرح", receivedAt: "2026-01-01T10:00:00Z", mode: "detailed", status: "review", photos: 0, projectId: "12345678", entry: { tx_type: "هزینه ساخت", amount: "500", date: "1405/01/01", receipt_text: "متن" }, ...over });
  it("maps phone documents to review, approved and rejected rows", () => {
    expect(statusOfItem(item({}))).toBe("review");
    expect(statusOfItem(item({ status: "decided", decision: "approve" }))).toBe("approved");
    expect(statusOfItem(item({ status: "decided", decision: "reject" }))).toBe("rejected");
    expect(itemToRow(item({})).amount).toBe("500");
    expect(itemToRow(item({ status: "pending", mode: "quick", entry: undefined })).status).toBe("review");
  });
  it("lists feed rows, phone rows and daily reports of a project with running row numbers", () => {
    const feed = [{ id: "f1", row_number: 7, status: "approved" as const, status_color: "#112233", date: "1405/01/02", tx_type: "ورودی", sub_type: "", amount: "1", description: "", phase: "", subphase: "", party: "", source: "bot", fields: {} }];
    const report = { id: "r1", reportDate: "۱۴۰۵/۰۱/۰۳", phase: "", weather: "آفتابی", temperature: "", body: "گزارش" };
    const rows = rowsForProject(feed, [item({}), item({ id: "other", projectId: "99999999" })], [report], "12345678");
    expect(rows.map(r => r.row_number)).toEqual([7, 8, 9]);
    expect(rows.map(r => r.origin)).toEqual(["feed", "item", "report"]);
    expect(reportToRow(report).sub_type).toBe("گزارش روزانه");
  });
  it("builds a wizard document from a row", () => {
    const row = itemToRow(item({ status: "decided", decision: "reject" }));
    const back = rowToItem(row, "پروژه");
    expect(back.id).toBe("i1");
    expect(back.entry?.tx_type).toBe("هزینه ساخت");
    expect(back.decision).toBe("reject");
  });
});
