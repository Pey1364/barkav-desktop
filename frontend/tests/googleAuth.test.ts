// FD-21: Native routing, errors and browser GIS behavior.
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ native: false, token: vi.fn() }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => mocks.native }, registerPlugin: () => ({ accessToken: mocks.token }) }));
import { accessToken, forgetToken } from "../src/drive/gis";
import { GOOGLE_CLIENT_ID } from "../src/config";
describe("Google authentication", () => {
  beforeEach(() => { forgetToken(); mocks.native = true; mocks.token.mockReset(); });
  it("routes native requests to the plugin", async () => {
    mocks.token.mockResolvedValue({ token: "token" });
    expect(await accessToken(false)).toBe("token");
    expect(await accessToken(true)).toBe("token");
    expect(mocks.token).toHaveBeenNthCalledWith(1, { interactive: false, serverClientId: GOOGLE_CLIENT_ID });
    expect(mocks.token).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["NO_ACCOUNT", "حساب Google پیدا نشد"],
    ["CANCELLED", "ورود به Google لغو شد"],
    ["NETWORK", "اتصال به Google برقرار نشد"],
    ["CONSENT", "اجازهٔ دسترسی به Drive داده نشده است"],
  ])("maps %s to its Persian message", async (code, message) => {
    mocks.token.mockRejectedValue({ code });
    await expect(accessToken(true)).rejects.toThrow(message);
  });
  it("requests interactive authorization only when silent consent is needed", async () => {
    mocks.token.mockRejectedValueOnce({code: "CONSENT"}).mockResolvedValueOnce({token: "granted"});
    expect(await accessToken(true)).toBe("granted");
    expect(mocks.token).toHaveBeenNthCalledWith(1, {interactive: false, serverClientId: GOOGLE_CLIENT_ID});
    expect(mocks.token).toHaveBeenNthCalledWith(2, {interactive: true, serverClientId: GOOGLE_CLIENT_ID});
  });
  it("reports missing consent when the native plugin returns an empty token", async () => {
    mocks.token.mockResolvedValue({ token: "" });
    await expect(accessToken(false)).rejects.toThrow("اجازهٔ دسترسی به Drive داده نشده است");
  });
  it("uses GIS in the browser", async () => {
    mocks.native = false;
    vi.stubGlobal("document", { createElement: () => ({}), head: { appendChild: (script: { onload: () => void }) => queueMicrotask(() => script.onload()) } });
    vi.stubGlobal("window", {});
    window.google = { accounts: { oauth2: { initTokenClient: (config) => { queueMicrotask(() => config.callback({ access_token: "web" })); return { requestAccessToken: vi.fn() }; } } } };
    expect(await accessToken(false)).toBe("web");
    expect(mocks.token).not.toHaveBeenCalled();
  });
});
