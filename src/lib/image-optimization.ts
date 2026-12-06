export type ImageProfile = "banner" | "profile" | "evidence" | "site-asset";

type ImageSettings = {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  minQuality?: number;
  maxBytes?: number;
};

const PROFILES: Record<ImageProfile, ImageSettings> = {
  // Keep tournament banners lightweight because they are displayed across public pages.
  banner: { maxWidth: 1280, maxHeight: 720, quality: 0.72, minQuality: 0.48, maxBytes: 500 * 1024 },
  profile: { maxWidth: 640, maxHeight: 640, quality: 0.78, minQuality: 0.55, maxBytes: 300 * 1024 },
  evidence: { maxWidth: 1600, maxHeight: 1600, quality: 0.78, minQuality: 0.55, maxBytes: 1024 * 1024 },
  "site-asset": { maxWidth: 1600, maxHeight: 900, quality: 0.72, minQuality: 0.5, maxBytes: 500 * 1024 },
};

function canvasToWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error("Could not compress the image.")),
      "image/webp",
      quality,
    );
  });
}

/** Compress user-uploaded images in the browser so Storage serves smaller originals. */
export async function optimizeImageUpload(file: File, profile: ImageProfile): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const settings = PROFILES[profile];
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("The image could not be read."));
      img.src = objectUrl;
    });

    const scale = Math.min(1, settings.maxWidth / image.naturalWidth, settings.maxHeight / image.naturalHeight);
    let width = Math.max(1, Math.round(image.naturalWidth * scale));
    let height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image compression is not supported in this browser.");

    const minQuality = settings.minQuality ?? settings.quality;
    let quality = settings.quality;
    let blob: Blob | null = null;

    // First lower WebP quality. If the banner is still over budget, progressively
    // reduce dimensions and retry. Other image profiles keep their existing behavior.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      blob = await canvasToWebp(canvas, quality);

      if (!settings.maxBytes || blob.size <= settings.maxBytes) break;

      if (quality > minQuality) {
        quality = Math.max(minQuality, quality - 0.08);
      } else {
        width = Math.max(1, Math.round(width * 0.85));
        height = Math.max(1, Math.round(height * 0.85));
        if (width === canvas.width && height === canvas.height) break;
      }
    }

    if (!blob) throw new Error("Could not compress the image.");
    if (settings.maxBytes && blob.size > settings.maxBytes) {
      throw new Error("This image is still too large after compression. Please use a simpler image.");
    }

    const baseName = (file.name.split(".").slice(0, -1).join(".") || file.name).replace(/[^a-zA-Z0-9._-]/g, "_");
    return new File([blob], baseName + ".webp", { type: "image/webp", lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
