import { supabase } from "@/integrations/supabase/client";

export const MENU_IMAGES_BUCKET = "menu-images";

/** Create a short-lived signed URL for a single menu image path. */
export async function signMenuImageUrl(path: string, expiresIn = 60 * 60): Promise<string | null> {
  if (!path) return null;
  const urls = await signMenuImageUrls([path], expiresIn);
  return urls[path] ?? null;
}

/** Batch-sign multiple paths. Returns a { path -> signedUrl } map. */
export async function signMenuImageUrls(
  paths: string[],
  expiresIn = 60 * 60,
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  if (unique.length === 0) return {};
  const out: Record<string, string> = {};
  for (let start = 0; start < unique.length; start += 100) {
    const { data, error } = await supabase.functions.invoke("menu-image-links", {
      body: { paths: unique.slice(start, start + 100), expires_in: Math.max(60, Math.min(3600, expiresIn)) },
    });
    if (error || !data?.urls) return {};
    Object.assign(out, data.urls);
  }
  return out;
}
