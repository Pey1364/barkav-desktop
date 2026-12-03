// FD-14: Android Keystore storage; browser storage lasts only for this session.
import { Capacitor, registerPlugin } from "@capacitor/core";

const KEY = "barkav-field.passphrase";
const native = registerPlugin<{ get(): Promise<{ value?: string }>; set(options: { value: string }): Promise<void>; clear(): Promise<void> }>("Passphrase");
const android = () => Capacitor.getPlatform() === "android";

export async function loadPassphrase(): Promise<string | null> {
  const legacy = localStorage.getItem(KEY);
  if (legacy !== null) {
    await savePassphrase(legacy);
    localStorage.removeItem(KEY);
  }
  return android() ? (await native.get()).value ?? null : sessionStorage.getItem(KEY);
}
export async function savePassphrase(value: string): Promise<void> {
  if (android()) await native.set({ value });
  else sessionStorage.setItem(KEY, value);
}
export async function clearPassphrase(): Promise<void> {
  if (android()) await native.clear();
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}
