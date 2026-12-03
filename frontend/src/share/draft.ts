// FD-07s: validation and conversion of a received share into a document draft.
import type { DocumentDraft } from "../sync/service";

export const MAX_SHARE_BYTES = 15 * 1024 * 1024;

export interface SharedFile {
  name: string;
  mime: string;
  size: number;
  webPath: string;
}

export interface ReceivedShare {
  files: SharedFile[];
  text?: string;
  tooBig?: boolean;
}

export async function shareToDraft(share: ReceivedShare): Promise<DocumentDraft> {
  if (share.tooBig || share.files.some((file) => !Number.isSafeInteger(file.size) || file.size < 0) ||
      share.files.reduce((sum, file) => sum + file.size, 0) > MAX_SHARE_BYTES) {
    throw new Error("حجم فایل‌ها بیش از ۱۵ مگابایت است.");
  }
  const photos: File[] = [];
  const files: File[] = [];
  for (const item of share.files) {
    if (!item.mime.startsWith("image/") && item.mime !== "application/pdf") {
      throw new Error("نوع فایل پشتیبانی نمی‌شود.");
    }
    const response = await fetch(item.webPath);
    if (!response.ok) throw new Error("خواندن فایل اشتراک‌گذاری‌شده ممکن نشد.");
    const blob = await response.blob();
    if (blob.size !== item.size) throw new Error("اندازهٔ فایل دریافتی معتبر نیست.");
    const file = new File([blob], item.name, { type: item.mime });
    (item.mime.startsWith("image/") ? photos : files).push(file);
  }
  return { id: crypto.randomUUID(), mode: "quick", caption: share.text ?? "", photos, files, source: "share" };
}
