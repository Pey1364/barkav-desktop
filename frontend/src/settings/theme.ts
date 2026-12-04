// FD-33: Light or dark theme, remembered on this phone only.
export type Theme = "light" | "dark";
export const THEME_KEY = "barkav.field.theme";

export function loadTheme(): Theme {
  try { return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}

export function applyTheme(theme: Theme): void {
  if (typeof document !== "undefined") document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage may be blocked; the theme still applies for this session */ }
}
