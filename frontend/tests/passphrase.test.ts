// FD-14: browser migration and mocked Android secure storage.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ platform: "web", get: vi.fn(), set: vi.fn(), clear: vi.fn() }));
vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => m.platform }, registerPlugin: () => ({ get: m.get, set: m.set, clear: m.clear }) }));
import { loadPassphrase, savePassphrase, clearPassphrase } from "../src/settings/passphrase";
function storage() { const data = new Map<string,string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string,v: string) => data.set(k,v), removeItem: (k: string) => data.delete(k) }; }
beforeEach(() => { vi.stubGlobal("localStorage", storage()); vi.stubGlobal("sessionStorage", storage()); m.platform = "web"; vi.clearAllMocks(); });
it("moves legacy browser value into session storage and clears it", async () => {
 localStorage.setItem("barkav-field.passphrase", "example"); expect(await loadPassphrase()).toBe("example");
 expect(localStorage.getItem("barkav-field.passphrase")).toBeNull(); await clearPassphrase(); expect(await loadPassphrase()).toBeNull();
});
it("migrates to native storage only after successful encryption", async () => {
 m.platform = "android"; localStorage.setItem("barkav-field.passphrase", "example"); m.set.mockRejectedValueOnce(Error());
 await expect(loadPassphrase()).rejects.toThrow(); expect(localStorage.getItem("barkav-field.passphrase")).toBe("example");
 m.set.mockResolvedValue(undefined); m.get.mockResolvedValue({value:"example"}); expect(await loadPassphrase()).toBe("example");
 expect(m.set).toHaveBeenCalledWith({value:"example"}); expect(localStorage.getItem("barkav-field.passphrase")).toBeNull();
 await savePassphrase("new"); await clearPassphrase(); expect(m.clear).toHaveBeenCalled();
});
