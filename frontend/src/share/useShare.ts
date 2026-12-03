// FD-07s: native share listener and cold-start retrieval.
import { useEffect } from "react";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { shareToDraft, type ReceivedShare } from "./draft";
import type { DocumentDraft } from "../sync/service";
const plugin = registerPlugin<{ getPendingShare(): Promise<ReceivedShare>; consumeShare(options: { deliveryId: string }): Promise<void>; addListener(event: "shareReceived", cb: (share: ReceivedShare) => void): Promise<PluginListenerHandle> }>("FieldShare");
export function useShare(onDraft: (draft: DocumentDraft) => void, onError: (message: string) => void) {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let alive = true; let handle: PluginListenerHandle | undefined;
    const received = new Set<string>();
    const receive = async (data: ReceivedShare & { error?: boolean; deliveryId?: string }) => {
      if (!data || (!data.files && !data.error)) return;
      if (data.deliveryId && received.has(data.deliveryId)) return;
      if (data.deliveryId) { received.add(data.deliveryId); await plugin.consumeShare({ deliveryId: data.deliveryId }); }
      try {
        if (data.error) throw new Error("خواندن فایل اشتراک‌گذاری‌شده ممکن نشد.");
        const normalized = { ...data, files: data.files.map(f => ({ ...f, webPath: f.webPath || Capacitor.convertFileSrc((f as typeof f & { path: string }).path) })) };
        const draft = await shareToDraft(normalized); if (alive) onDraft(draft);
      } catch (e) { if (alive) onError(e instanceof Error ? e.message : "دریافت ناموفق بود."); }
    };
    void plugin.addListener("shareReceived", receive).then(async h => { handle = h; if (!alive) { await h.remove(); return; } await receive(await plugin.getPendingShare()); });
    return () => { alive = false; void handle?.remove(); };
  }, [onDraft, onError]);
}
