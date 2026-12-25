/**A WebView may block downloads; sharing the file is the reliable path there.*/

import { afterEach, describe, expect, it, vi } from "vitest";

import { saveFile } from "@/utils/download";

const blob = () => new Blob(["a,b"], { type: "text/csv" });

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true });
  Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
});

describe("saveFile", () => {
  it("uses the native share sheet when the browser can share files", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", { value: share, configurable: true });

    await expect(saveFile(blob(), "hisobot.csv")).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ title: "hisobot.csv", files: [expect.any(File)] }),
    );
  });

  it("reports a cancelled share without falling back", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError"));
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", { value: share, configurable: true });

    await expect(saveFile(blob(), "hisobot.csv")).resolves.toBe("cancelled");
  });

  it("falls back to an anchor download when sharing is unavailable", async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    Object.defineProperty(URL, "createObjectURL", { value: () => "blob:x", configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: () => undefined, configurable: true });

    await expect(saveFile(blob(), "hisobot.csv")).resolves.toBe("downloaded");
    expect(click).toHaveBeenCalledTimes(1);
  });
});
