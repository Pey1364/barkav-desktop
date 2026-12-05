// FD-35: Profile data kept on this phone, the passphrase change and the sign-out.
// The passphrase is never logged and never stored in plain text; the profile holds no secret.
import { open, seal } from "../crypto/envelope";
import { forgetToken } from "../drive/gis";
import { queuedDocuments, replaceQueued } from "../queue/outbox";
import { clearPassphrase, savePassphrase } from "./passphrase";

export interface Profile { email: string; name: string }
export const PROFILE_KEY = "barkav.field.profile.v1";

export function loadProfile(): Profile {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}");
    const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    return { email: typeof raw.email === "string" ? raw.email : "", name: typeof raw.name === "string" ? raw.name : "" };
  } catch { return { email: "", name: "" }; }
}

export function profileError(profile: Profile): string | null {
  const email = profile.email.trim();
  return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "نشانی ایمیل معتبر نیست." : null;
}

export function saveProfile(profile: Profile): Profile {
  const error = profileError(profile);
  if (error) throw new Error(error);
  const clean = { email: profile.email.trim(), name: profile.name.trim() };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
  return clean;
}

/** Re-seals every queued document with the new passphrase, then stores it. Documents that cannot be opened are left untouched. */
export async function changePassphrase(oldPassphrase: string | null, next: string): Promise<{ resealed: number }> {
  const value = next.trim();
  if (!value) throw new Error("عبارت عبور خالی است.");
  let resealed = 0;
  if (oldPassphrase && oldPassphrase !== value) {
    for (const entry of await queuedDocuments()) {
      try {
        await replaceQueued(entry.clientId, await seal(await open(entry.bytes, oldPassphrase), value));
        resealed += 1;
      } catch { /* an item sealed with another passphrase stays as it is */ }
    }
  }
  await savePassphrase(value);
  return { resealed };
}

/** Signs out: forgets the Google token and the passphrase. The next opening asks for both again. */
export async function signOut(): Promise<void> {
  forgetToken();
  await clearPassphrase();
}
