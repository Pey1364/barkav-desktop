// FD-37: tiny helpers for tests that call components as plain functions with mocked hooks.
export function find(node: any, predicate: (node: any) => boolean): any {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) return node.map(child => find(child, predicate)).find(Boolean);
  return predicate(node) ? node : find(node.props?.children, predicate);
}
export function findAll(node: any, predicate: (node: any) => boolean, out: any[] = []): any[] {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) { node.forEach(child => findAll(child, predicate, out)); return out; }
  if (predicate(node)) out.push(node);
  return findAll(node.props?.children, predicate, out);
}
export const tick = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
