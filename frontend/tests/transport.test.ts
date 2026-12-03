// FD-17: Verify the Drive transport boundary.
import { expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ token: vi.fn(async () => 'token'), folder: vi.fn(async () => 'folder'), upload: vi.fn(async () => 'id'), list: vi.fn(async () => [{id:'a', name:'n', modified:'t'}]), get: vi.fn(async () => new Uint8Array([3])), remove: vi.fn(async () => {}) }));
vi.mock('../src/drive/gis', () => ({accessToken: m.token}));
vi.mock('../src/drive/drive', () => ({findOrCreateFolder: m.folder, uploadFile: m.upload, listFileMetadata: m.list, downloadFile: m.get, removeFile: m.remove}));
import { DriveTransport } from '../src/transport/transport';
it('delegates operations with the token and folder', async () => {
  const t = new DriveTransport(true); const bytes = new Uint8Array([1]);
  expect(await t.put('meta', 'projects.json', bytes)).toBe('id');
  expect(await t.list('meta')).toEqual([{id:'a', name:'n', modified:'t'}]);
  expect(await t.get('a')).toEqual(new Uint8Array([3])); await t.remove('a');
  expect(m.token).toHaveBeenCalledWith(true); expect(m.folder).toHaveBeenCalledWith('token', 'meta');
  expect(m.upload).toHaveBeenCalledWith('token', 'folder', 'projects.json', bytes);
  expect(m.list).toHaveBeenCalledWith('token', 'folder'); expect(m.get).toHaveBeenCalledWith('token', 'a'); expect(m.remove).toHaveBeenCalledWith('token', 'a');
});
