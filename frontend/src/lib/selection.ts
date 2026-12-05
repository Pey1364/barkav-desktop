// FD-31: Row selection helpers shared by every list (tick one row, tick all visible rows).
export function toggleId(selected: string[], id: string): string[] {
  return selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
}

export function allSelected(selected: string[], visible: string[]): boolean {
  return visible.length > 0 && visible.every(id => selected.includes(id));
}

/** Ticks every visible row, or un-ticks them all; rows hidden by a filter keep their state. */
export function toggleAll(selected: string[], visible: string[]): string[] {
  if (allSelected(selected, visible)) return selected.filter(id => !visible.includes(id));
  return [...new Set([...selected, ...visible])];
}
