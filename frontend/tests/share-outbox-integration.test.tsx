// FD-20: Share confirmation through the app and sealed outbox, using synthetic data.
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
const h = vi.hoisted(() => ({ states: [] as any[], index: 0, effects: [] as (() => void)[], share: null as any, queue: [] as any[], sealed: [] as any[] }));
vi.mock('react', async () => ({ ...await vi.importActual<typeof import('react')>('react'),
  useId: () => 'project', useCallback: (fn: any) => fn,
  useState: (initial: any) => { const i = h.index++; if (!(i in h.states)) h.states[i] = typeof initial === 'function' ? initial() : initial; return [h.states[i], (v: any) => { h.states[i] = typeof v === 'function' ? v(h.states[i]) : v; }]; },
  useEffect: (fn: () => void) => { h.effects.push(fn); },
}));
vi.mock('../src/share/useShare', () => ({useShare: (fn: any) => { h.share = fn; }}));
vi.mock('../src/settings/passphrase', () => ({loadPassphrase: async () => 'test-pass', savePassphrase: vi.fn(), clearPassphrase: vi.fn()}));
vi.mock('../src/drive/gis', () => ({preloadGoogle: vi.fn(), accessToken: async () => 'token'}));
vi.mock('../src/transport/transport', () => ({getTransport: () => ({list: async () => []})}));
vi.mock('../src/crypto/envelope', async () => ({...await vi.importActual<typeof import('../src/crypto/envelope')>('../src/crypto/envelope'), seal: async (payload: any, pass: string) => { h.sealed.push({payload, pass}); return new Uint8Array([9, 8]); }}));
vi.mock('../src/queue/outbox', () => ({queuedDocuments: async () => h.queue.map(x => ({...x})), enqueue: async (clientId: string, name: string, bytes: Uint8Array) => { h.queue.push({clientId, name, bytes, attempts: 0}); }, retryOutbox: async () => {}}));
import { App } from '../src/App';
import { ShareConfirm } from '../src/share/ShareConfirm';
import { ProjectPicker } from '../src/projects/ProjectPicker';
import { DocumentsList } from '../src/documents/DocumentsList';
function find(n: any, pred: (e: ReactElement<any>) => boolean): any { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.map(x => find(x, pred)).find(Boolean); return pred(n) ? n : find(n.props?.children, pred); }
const tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function app() { h.index = 0; return App(); }
beforeEach(async () => {
 h.states = []; h.index = 0; h.effects = []; h.queue = []; h.sealed = [];
 const storage = new Map<string,string>();
 vi.stubGlobal('localStorage', {getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v)});
 vi.stubGlobal('window', new EventTarget());
 app(); const effects = h.effects.splice(0); effects.forEach(fn => fn()); await tick();
});
it('starts with no sample documents or queued entries', async () => {
 const list = find(app(), e => e.type === DocumentsList);
 expect(list.props.items).toEqual([]);
 expect(h.queue).toEqual([]);
});
async function send(files: File[], caption: string) {
 const draft = {id:'doc-1', mode:'quick' as const, caption, photos:[], files, source:'share' as const};
 h.share(draft); const element = find(app(), e => e.type === ShareConfirm); expect(element).toBeTruthy();
 const appStates = h.states; h.states = []; h.index = 0; h.effects = [];
 let view = ShareConfirm(element.props);
 find(view, e => e.type === ProjectPicker).props.onChange({id:'project-1', name:'پروژه'});
 find(view, e => e.type === 'button' && e.props.children === '\u0648\u0631\u0648\u062f\u06cc').props.onClick();
 h.index = 0; view = ShareConfirm(element.props);
 find(view, e => e.type === 'button' && e.props.children === '\u0628\u0639\u062f\u06cc').props.onClick();
 h.index = 0; view = ShareConfirm(element.props);
 find(view, e => e.type === 'button' && e.props.children === '\u0628\u0639\u062f\u06cc').props.onClick();
 h.index = 0; view = ShareConfirm(element.props);
 h.states = appStates;
 await find(view, e => e.type === 'button' && e.props.children === '\u0627\u0631\u0633\u0627\u0644 \u0628\u0631\u0627\u06cc \u0628\u0631\u0631\u0633\u06cc').props.onClick(); await tick();
}
it.each([['PDF', [new File(['pdf'], 'test.pdf', {type:'application/pdf'})], 'شرح'], ['text only', [], 'متن تنها']])('sends %s through confirmation to the sealed outbox', async (_label, files, caption) => {
 await send(files, caption);
 expect(h.sealed).toHaveLength(1);
 expect(h.sealed[0]).toMatchObject({pass:'test-pass', payload:{kind:'document', id:'doc-1', caption, project_id:'project-1', project_name:'پروژه', source:'share', images_b64:[]}});
 if (files.length) expect(h.sealed[0].payload.attachments).toEqual([{name:'test.pdf', mime:'application/pdf', b64:'cGRm'}]);
 else expect(h.sealed[0].payload.attachments).toBeUndefined();
 expect(h.queue).toEqual([expect.objectContaining({name:'doc-1.json', bytes:new Uint8Array([9,8]), clientId:h.sealed[0].payload.client_id})]);
});
it('updates the displayed document queue state when the outbox event fires', async () => {
 await send([], 'متن');
 let list = find(app(), e => e.type === DocumentsList); expect(list.props.items[0].queueStatus).toBe('waiting');
 h.queue[0].attempts = 1; window.dispatchEvent(new Event('barkav-outbox-change')); await tick();
 list = find(app(), e => e.type === DocumentsList); expect(list.props.items[0].queueStatus).toBe('retry');
 h.queue = []; window.dispatchEvent(new Event('barkav-outbox-change')); await tick();
 list = find(app(), e => e.type === DocumentsList); expect(list.props.items[0].queueStatus).toBeUndefined();
});
