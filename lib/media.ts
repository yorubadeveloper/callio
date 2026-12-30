import { PICTURE_SIDE } from "@/lib/chat-limits";
import { tr } from "@/lib/i18n";

export interface Picture {
  /** Base64 JPEG, without the "data:" part. */
  data: string;
  url: string;
  width: number;
  height: number;
}

// Four of these have to fit in one request (the site takes 4.5 MB).
const MAX_BASE64 = 1_000_000;

/** A picture from their device as a small JPEG. Throws when the browser can't open it. */
export async function shrinkPicture(file: Blob): Promise<Picture> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(tr("That picture couldn't be opened. Try a JPEG or PNG."));
  });
  let scale = Math.min(1, PICTURE_SIDE / Math.max(bitmap.width, bitmap.height));
  let quality = 0.82;
  try {
    for (;;) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error(tr("That picture couldn't be opened. Try another one."));
      ctx.fillStyle = "#fff"; // see-through pictures
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", quality);
      const data = url.slice(url.indexOf(",") + 1);
      if (data.length <= MAX_BASE64) return { data, url, width: canvas.width, height: canvas.height };
      scale *= 0.8;
      quality = 0.72;
    }
  } finally {
    bitmap.close();
  }
}

export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error(tr("That recording couldn't be read. Try again.")));
    reader.readAsDataURL(blob);
  });
}
