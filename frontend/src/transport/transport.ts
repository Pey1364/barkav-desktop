// FD-17: Transport boundary; folders are logical Drive folder names.
import { downloadFile, findOrCreateFolder, listFileMetadata, removeFile, uploadFile } from "../drive/drive";
import { accessToken } from "../drive/gis";

export interface Transport {
  put(folder: string, name: string, bytes: Uint8Array): Promise<string>;
  list(folder: string): Promise<{id: string; name: string; modified: string}[]>;
  get(id: string): Promise<Uint8Array>;
  remove(id: string): Promise<void>;
}
async function folderPath(token: string, path: string): Promise<string> {
  const parts = path.split("/");
  if (parts.some(part => !part || part === "." || part === "..")) throw new Error("مسیر نامعتبر است.");
  let parent: string | undefined;
  for (const part of parts) parent = parent ? await findOrCreateFolder(token, part, parent) : await findOrCreateFolder(token, part);
  return parent!;
}
export class DriveTransport implements Transport {
  constructor(private interactive = false) {}
  async put(folder: string, name: string, bytes: Uint8Array) { const t = await accessToken(this.interactive); return uploadFile(t, await folderPath(t, folder), name, bytes); }
  async list(folder: string) { const t = await accessToken(this.interactive); return listFileMetadata(t, await folderPath(t, folder)); }
  async get(id: string) { return downloadFile(await accessToken(this.interactive), id); }
  async remove(id: string) { await removeFile(await accessToken(this.interactive), id); }
}
export function getTransport(interactive = false): Transport { return new DriveTransport(interactive); }
