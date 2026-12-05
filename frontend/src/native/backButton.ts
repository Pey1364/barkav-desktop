// FD-34: Android back button rules, and closing the app (Capacitor App plugin).
import { App } from "@capacitor/app";

export type BackAction = "close-overlay" | "go-home" | "confirm-exit" | "keep-exit-confirm" | "dismiss-exit-confirm";
export interface BackState { overlayOpen: boolean; tab: string; exitConfirmOpen: boolean; sinceLastBackMs: number }
export const DOUBLE_BACK_MS = 700;

/** Back closes the top screen; from any tab it goes Home; on Home it asks before leaving. */
export function decideBack(state: BackState): BackAction {
  if (state.exitConfirmOpen) return state.sinceLastBackMs < DOUBLE_BACK_MS ? "keep-exit-confirm" : "dismiss-exit-confirm";
  if (state.overlayOpen) return "close-overlay";
  if (state.tab !== "home") return "go-home";
  return "confirm-exit";
}

/** Listens to the hardware back button; returns a function that stops listening. */
export function registerBackButton(handler: () => void): () => void {
  let remove: (() => void) | undefined;
  let stopped = false;
  try {
    void App.addListener("backButton", () => handler()).then(handle => {
      if (stopped) void handle.remove(); else remove = () => { void handle.remove(); };
    }).catch(() => undefined);
  } catch { /* no App plugin (browser tests): the back button simply is not available */ }
  return () => { stopped = true; remove?.(); };
}

/** Closes the app without signing out. Returns false when the platform cannot close it (browser). */
export async function closeApp(): Promise<boolean> {
  try { await App.exitApp(); return true; } catch { return false; }
}
