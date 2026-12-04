// FD-26: synthetic coverage of the document list wizard action.
import { expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ values: [] as any[], index: 0 }));
vi.mock("react", async () => ({ ...await vi.importActual<typeof import("react")>("react"), useState: (initial: unknown) => { const i = state.index++; if (!(i in state.values)) state.values[i] = initial; return [state.values[i], (value: any) => { state.values[i] = typeof value === "function" ? value(state.values[i]) : value; }]; }, useEffect: () => {}, useCallback: (fn: any) => fn }));
vi.mock("../src/share/useShare", () => ({ useShare: () => {} }));
import { DocumentsList } from "../src/documents/DocumentsList";
import { App } from "../src/App";
import { ShareConfirm } from "../src/share/ShareConfirm";
import type { FieldItem } from "../src/data/sample";
function find(node: any, predicate: (node: any) => boolean): any {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) return node.map(child => find(child, predicate)).find(Boolean);
  return predicate(node) ? node : find(node.props?.children, predicate);
}
it("opens the wizard for the selected document instead of showing direct decisions", () => {
  state.values = []; state.index = 0;
  const item: FieldItem = { id: "synthetic", caption: "سند آزمایشی", receivedAt: "2026-01-01T10:00:00Z", mode: "detailed", status: "review", photos: 0 };
  const onWizard = vi.fn();
  const view = DocumentsList({ items: [item], busy: false, onEdit: vi.fn(), onDelete: vi.fn(), onWizard });
  const button = find(view, n => n.type === "button" && n.props.children === "ویزارد ثبت");
  expect(button.props["aria-description"]).toBe("باز کردن ویزارد ثبت و تصمیم");
  expect(find(view, n => n.type === "button" && ["تأیید", "رد"].includes(n.props.children))).toBeFalsy();
  button.props.onClick();
  expect(onWizard).toHaveBeenCalledWith(item);
});

it("opens the shared decision wizard with the chosen document", () => {
  state.values = []; state.index = 0;
  const render = () => { state.index = 0; return App(); };
  render();
  state.values[3] = "synthetic passphrase";
  const item: FieldItem = { id: "synthetic", caption: "سند آزمایشی", receivedAt: "2026-01-01T10:00:00Z", mode: "detailed", status: "review", photos: 0, entry: { tx_type: "ورودی", receipt_text: "متن" } };
  find(render(), n => n.type === DocumentsList).props.onWizard(item);
  const wizard = find(render(), n => n.type === ShareConfirm);
  expect(wizard.props.draft.id).toBe(item.id);
  expect(wizard.props.draft.entry).toEqual(item.entry);
  expect(wizard.props.onDecision).toBeTypeOf("function");
});
