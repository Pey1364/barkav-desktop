// FD-18: Exercise the queue against an asynchronous in-memory IndexedDB substitute.
import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({put: vi.fn()}));
vi.mock('../src/transport/transport', () => ({getTransport: () => ({put: mocks.put})}));
import { enqueue, queuedDocuments, retryOutbox } from '../src/queue/outbox';
function fakeIndexedDB() {
  const rows = new Map<string, any>();
  const db = {close() {}, createObjectStore() {}, transaction() {
    const tx: any = {error: null, objectStore() { return {
      getAll: () => request(() => [...rows.values()]),
      add: (value: any) => request(() => { if (rows.has(value.clientId)) throw Error('duplicate'); rows.set(value.clientId, structuredClone(value)); }),
      put: (value: any) => request(() => rows.set(value.clientId, structuredClone(value))),
      delete: (key: string) => request(() => rows.delete(key)),
    }; }};
    function request(operation: () => unknown) {
      const req: any = {};
      setTimeout(() => { try { req.result = operation(); tx.oncomplete(); } catch (e) { tx.error = e; tx.onerror(); } }, 0);
      return req;
    }
    return tx;
  }};
  return {open() { const req: any = {result: db}; setTimeout(() => { req.onupgradeneeded?.(); req.onsuccess(); }, 0); return req; }};
}
beforeEach(() => { vi.stubGlobal('indexedDB', fakeIndexedDB()); mocks.put.mockReset(); });
it('deduplicates and stores only sealed bytes and retry metadata', async () => {
  const sealed = new Uint8Array([8, 9]);
  await enqueue('client', 'id.json', sealed); await enqueue('client', 'id.json', new Uint8Array([1]));
  const rows = await queuedDocuments();
  expect(rows).toEqual([{clientId:'client', name:'id.json', bytes:sealed, attempts:0, nextAttempt:0}]);
  expect(JSON.stringify(rows)).not.toContain('passphrase');
});
it('keeps failures, respects backoff and removes successful retries', async () => {
  mocks.put.mockRejectedValueOnce(Error('offline')).mockResolvedValue('remote');
  await enqueue('client', 'id.json', new Uint8Array([8])); await retryOutbox(true);
  expect((await queuedDocuments())[0]).toMatchObject({attempts:1});
  await retryOutbox(); expect(mocks.put).toHaveBeenCalledTimes(1);
  await retryOutbox(true); expect(mocks.put).toHaveBeenCalledTimes(2); expect(await queuedDocuments()).toEqual([]);
});
