import type { SupabaseClient } from "@supabase/supabase-js";

type CachedUrl = { url: string; expiresAt: number };

// Process-local cache reuses signed tokens on warm server instances.
// Scope distinguishes user-owned assets, such as player:<player_id>.
const signedUrlCache = new Map<string, CachedUrl>();
const MAX_CACHE_ENTRIES = 500;
const EXPIRY_SAFETY_SECONDS = 300;

export async function getCachedSignedUrls(
  db: SupabaseClient,
  bucket: string,
  paths: string[],
  expiresIn: number,
  scope: string,
): Promise<Map<string, string>> {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  const result = new Map<string, string>();
  const missing: string[] = [];
  const now = Date.now();

  for (const path of uniquePaths) {
    const key = `${bucket}:${scope}:${path}`;
    const cached = signedUrlCache.get(key);
    if (cached && cached.expiresAt > now) result.set(path, cached.url);
    else {
      if (cached) signedUrlCache.delete(key);
      missing.push(path);
    }
  }

  if (!missing.length) return result;
  const { data, error } = await db.storage.from(bucket).createSignedUrls(missing, expiresIn);
  if (error) throw error;

  const cacheUntil = now + Math.max(30, expiresIn - EXPIRY_SAFETY_SECONDS) * 1000;
  for (const item of data ?? []) {
    if (!item.path || !item.signedUrl || item.error) continue;
    const key = `${bucket}:${scope}:${item.path}`;
    if (signedUrlCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = signedUrlCache.keys().next().value;
      if (oldestKey) signedUrlCache.delete(oldestKey);
    }
    signedUrlCache.set(key, { url: item.signedUrl, expiresAt: cacheUntil });
    result.set(item.path, item.signedUrl);
  }
  return result;
}

export async function getCachedSignedUrl(
  db: SupabaseClient,
  bucket: string,
  path: string,
  expiresIn: number,
  scope: string,
): Promise<string | null> {
  const urls = await getCachedSignedUrls(db, bucket, [path], expiresIn, scope);
  return urls.get(path) ?? null;
}
