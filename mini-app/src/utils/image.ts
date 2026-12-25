/**Client-side image preparation for biometric frames.

Phone photos are several megabytes; the API rejects oversized bodies and no
extra pixels help face detection. Downscale to 1024px JPEG before upload.
*/

export function fileToBase64Frame(file: File, maxSize = 1024, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Kadr o‘qilmadi."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Kadr o‘qilmadi."));
      image.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Kadr o‘qilmadi."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality).split(",")[1] ?? "");
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**Raw base64 for uploads the server re-encodes itself (profile photo).*/
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Fayl o‘qilmadi."));
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.readAsDataURL(file);
  });
}
