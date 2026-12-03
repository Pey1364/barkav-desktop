// FD-07s: share draft conversion tests use only synthetic content.
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_SHARE_BYTES, shareToDraft } from "../src/share/draft";

afterEach(() => vi.unstubAllGlobals());

describe("shareToDraft", () => {
  it("maps images, PDFs and text in one share", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Blob(["abc"]))));
    const draft = await shareToDraft({ text: "توضیح", files: [
      { name: "a.jpg", mime: "image/jpeg", size: 3, webPath: "a" },
      { name: "b.pdf", mime: "application/pdf", size: 3, webPath: "b" },
      { name: "c.png", mime: "image/png", size: 3, webPath: "c" },
    ] });
    expect(draft.photos.map((file) => file.name)).toEqual(["a.jpg", "c.png"]);
    expect(draft.files?.map((file) => file.name)).toEqual(["b.pdf"]);
    expect(draft.caption).toBe("توضیح");
    expect(draft.source).toBe("share");
  });

  it("allows text alone", async () => {
    const draft = await shareToDraft({ files: [], text: "متن" });
    expect(draft.photos).toEqual([]);
    expect(draft.caption).toBe("متن");
  });

  it("rejects oversized content before fetching", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(shareToDraft({ files: [{ name: "a", mime: "image/jpeg", size: MAX_SHARE_BYTES + 1, webPath: "a" }] })).rejects.toThrow();
    await expect(shareToDraft({ files: [], tooBig: true })).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
