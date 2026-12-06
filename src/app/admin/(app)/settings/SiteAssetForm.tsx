"use client";

import { useRef, useState } from "react";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_NO_TOURNAMENT_IMAGE, NO_TOURNAMENT_IMAGE_KEY, SITE_ASSET_BUCKET } from "@/lib/site-settings";
import { optimizeImageUpload } from "@/lib/image-optimization";

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_ASPECT_RATIO = 16 / 9;
const IMAGE_ASPECT_TOLERANCE = 0.01;

export default function SiteAssetForm({ currentPath, currentUrl }: { currentPath: string | null; currentUrl: string }) {
  const [path, setPath] = useState(currentPath);
  const [url, setUrl] = useState(currentUrl);
  const [busy, setBusy] = useState(false);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function validateImage(file: File) {
    if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
    if (file.size > MAX_BYTES) throw new Error("Image must be 5 MB or smaller.");

    const objectUrl = URL.createObjectURL(file);
    try {
      const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => reject(new Error("The image could not be read."));
        image.src = objectUrl;
      });
      const ratio = dimensions.width / dimensions.height;
      if (Math.abs(ratio - IMAGE_ASPECT_RATIO) > IMAGE_ASPECT_TOLERANCE) {
        throw new Error("Image must use a 16:9 aspect ratio.");
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async function upload() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError("Please choose an image first.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await validateImage(file);
      const db = createClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const optimizedFile = await optimizeImageUpload(file, "site-asset");
      const newPath = "no-tournament/" + Date.now() + "-" + optimizedFile.name;

      const uploaded = await db.storage.from(SITE_ASSET_BUCKET).upload(newPath, optimizedFile, {
        cacheControl: "86400",
        upsert: false,
      });
      if (uploaded.error) throw uploaded.error;

      const { error: saveError } = await db
        .from("site_settings")
        .update({ value: newPath, updated_at: new Date().toISOString() })
        .eq("key", NO_TOURNAMENT_IMAGE_KEY);
      if (saveError) {
        await db.storage.from(SITE_ASSET_BUCKET).remove([newPath]);
        throw saveError;
      }

      const signed = await db.storage.from(SITE_ASSET_BUCKET).createSignedUrl(newPath, 3600);
      setPath(newPath);
      setUrl(signed.data?.signedUrl ?? DEFAULT_NO_TOURNAMENT_IMAGE);

      if (path) {
        await db.storage.from(SITE_ASSET_BUCKET).remove([path]);
      }
      if (inputRef.current) inputRef.current.value = "";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload image.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreDefault() {
    setRemoveBusy(true);
    setError(null);
    try {
      const db = createClient();
      const oldPath = path;
      const { error: saveError } = await db
        .from("site_settings")
        .update({ value: null, updated_at: new Date().toISOString() })
        .eq("key", NO_TOURNAMENT_IMAGE_KEY);
      if (saveError) throw saveError;

      if (oldPath) await db.storage.from(SITE_ASSET_BUCKET).remove([oldPath]);
      setPath(null);
      setUrl(DEFAULT_NO_TOURNAMENT_IMAGE);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not restore the default image.");
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <section className="card wide">
      <div className="eyebrow">PLAYER EXPERIENCE</div>
      <h2>No-Tournament Image</h2>
      <p className="muted">
        This image appears when there is no open tournament available for registration. Upload a new campaign/banner image here; no GitHub change or deployment is required.
      </p>

      <div className="site-asset-preview">
        <img src={url} alt="No tournament preview" />
      </div>

      <div className="grid2">
        <label className="field">
          <span>Upload image</span>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" />
          <small className="muted">JPG, PNG or WebP · max 5 MB · recommended 1920 × 1080 px (16:9). Any 16:9 image is accepted.</small>
        </label>
      </div>

      {error && <div className="notice red">{error}</div>}

      <div className="actions">
        <button className="btn" type="button" onClick={upload} disabled={busy || removeBusy}>
          {busy ? <><Spinner />Uploading…</> : "Upload & Replace"}
        </button>
        {path && (
          <button className="btn secondary" type="button" onClick={restoreDefault} disabled={busy || removeBusy}>
            {removeBusy ? <><Spinner />Restoring…</> : "Restore Default"}
          </button>
        )}
      </div>
    </section>
  );
}
