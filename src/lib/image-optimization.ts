export type ImageProfile = "banner" | "profile" | "evidence" | "site-asset";

const PROFILES: Record<ImageProfile, { maxWidth: number; maxHeight: number; quality: number }> = {
  banner: { maxWidth: 1600, maxHeight: 900, quality: 0.78 },
  profile: { maxWidth: 640, maxHeight: 640, quality: 0.78 },
  evidence: { maxWidth: 1600, maxHeight: 1600, quality: 0.78 },
  "site-asset": { maxWidth: 1600, maxHeight: 900, quality: 0.78 },
};

/** Compress user-uploaded images in the browser so Storage serves smaller originals on the Free plan. */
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
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image compression is not supported in this browser.");
    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => result ? resolve(result) : reject(new Error("Could not compress the image.")),
        "image/webp",
        settings.quality,
      );
    });
    const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]/g, "_");
    return new File([blob], baseName + ".webp", { type: "image/webp", lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
