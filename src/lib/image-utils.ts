const OPTIMIZABLE_HOST_SUFFIXES = [
  "res.cloudinary.com",
  ".amazonaws.com",
  ".r2.dev",
];

export function canOptimizeImage(src: string | null | undefined): boolean {
  if (!src) return false;
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const parsed = new URL(src);
    if (parsed.protocol !== "https:") return false;
    return OPTIMIZABLE_HOST_SUFFIXES.some(
      (suffix) =>
        parsed.hostname === suffix || parsed.hostname.endsWith(suffix)
    );
  } catch {
    return false;
  }
}
