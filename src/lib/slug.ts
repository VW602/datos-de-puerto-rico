/**
 * URL slugs for municipio pages: ASCII, lowercase, hyphenated, diacritics
 * stripped ("Juana Díaz" → "juana-diaz", "Peñuelas" → "penuelas"). Derived
 * from the official names, never typed by hand, so a renamed or added
 * municipio cannot drift from its address.
 */
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
