// FD-31: One-line Persian hint for a control; a long press on a touch screen shows it.
export function hint(text: string): { title: string; "aria-description": string } {
  return { title: text, "aria-description": text };
}
