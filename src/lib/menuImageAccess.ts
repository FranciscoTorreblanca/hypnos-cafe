export interface PublishedImage {
  path: string;
  businessId: string;
}

export function authorizedImagePaths(
  paths: string[],
  memberBusinessIds: string[],
  publishedImages: PublishedImage[],
  isSuperAdmin = false,
): string[] {
  const members = new Set(memberBusinessIds);
  const published = new Set(publishedImages.filter((image) => image.path.split("/")[0] === image.businessId).map((image) => image.path));
  return [...new Set(paths)].filter((path) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/.+/i.test(path) || path.split("/").includes("..")) return false;
    return isSuperAdmin || members.has(path.split("/")[0] ?? "") || published.has(path);
  });
}