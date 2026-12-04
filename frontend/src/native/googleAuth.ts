// FD-21: Native Google authorization; access tokens remain in memory only.
import { registerPlugin } from "@capacitor/core";
import { GOOGLE_CLIENT_ID } from "../config";

interface GoogleAuthPlugin {
  accessToken(options: { interactive: boolean; serverClientId: string }): Promise<{ token: string }>;
}
const plugin = registerPlugin<GoogleAuthPlugin>("GoogleAuth");
const messages: Record<string, string> = {
  NO_ACCOUNT: "حساب Google پیدا نشد. حسابی به گوشی اضافه کن و دوباره امتحان کن.",
  CANCELLED: "ورود به Google لغو شد.",
  NETWORK: "اتصال به Google برقرار نشد. اینترنت و خدمات Google Play را بررسی کن.",
  CONSENT: "اجازهٔ دسترسی به Drive داده نشده است. در تنظیمات وارد Google شو.",
};
let cached: { token: string; expiresAt: number } | null = null;
export function forgetNativeToken(): void { cached = null; }

async function requestToken(interactive: boolean): Promise<string> {
  try {
    const result = await plugin.accessToken({ interactive, serverClientId: GOOGLE_CLIENT_ID });
    if (!result.token) throw new Error("CONSENT");
    return result.token;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    const code = e.code ?? e.message ?? "NETWORK";
    throw Object.assign(new Error(messages[code] ?? messages.NETWORK), { code });
  }
}

// The Android API does not expose an expiry; renew conservatively before the usual one-hour lifetime.
export async function nativeAccessToken(interactive: boolean): Promise<string> {
  if (cached && Date.now() < cached.expiresAt) return cached.token;
  let token: string;
  try { token = await requestToken(false); }
  catch (error) {
    if (!interactive || (error as {code?: string}).code !== "CONSENT") throw error;
    token = await requestToken(true);
  }
  cached = { token, expiresAt: Date.now() + 45 * 60_000 };
  return token;
}
