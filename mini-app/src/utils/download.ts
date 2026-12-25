/**Saving a generated file on every surface, including Telegram WebViews.
 *
 * A plain anchor download is blocked in many in-app WebViews. When the browser
 * can share files (mobile), the native share sheet is the reliable path; the
 * anchor stays as the desktop fallback. The return value lets callers show an
 * honest message instead of claiming a download that never happened.
 */

export type SaveResult = "shared" | "downloaded" | "cancelled";

function isShareCancelled(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "AbortError" || error.name === "NotAllowedError")
  );
}

export async function saveFile(blob: Blob, filename: string): Promise<SaveResult> {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] }) && typeof navigator.share === "function") {
    try {
      await navigator.share({ files: [file], title: filename });
      return "shared";
    } catch (error) {
      if (isShareCancelled(error)) return "cancelled";
      // Any other failure falls back to the anchor download below.
    }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  // Firefox only follows a click when the anchor is in the document.
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser time to start the download before invalidating the URL.
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}

/**Raw base64 (no data-URL prefix) for APIs that accept an encoded file. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
