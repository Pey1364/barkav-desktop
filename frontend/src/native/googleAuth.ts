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
export async function nativeAccessToken(interactive: boolean): Promise<string> {
  try {
    const result = await plugin.accessToken({ interactive, serverClientId: GOOGLE_CLIENT_ID });
    if (!result.token) throw new Error("CONSENT");
    return result.token;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    throw new Error(messages[e.code ?? ""] ?? messages[e.message ?? ""] ?? messages.NETWORK);
  }
}
