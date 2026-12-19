/**
 * Municipio search, shared by every search box. No data imports, so any page
 * can use it without loading measures.
 */
/** Accent-insensitive search key: "Cataño" and "catano" match. */
export function searchKey(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function searchPlaces<T extends { name: string }>(
  places: T[],
  query: string,
  limit = 8,
): T[] {
  const key = searchKey(query);
  if (!key) return [];
  const starts = places.filter((place) => searchKey(place.name).startsWith(key));
  const contains = places.filter(
    (place) => !searchKey(place.name).startsWith(key) && searchKey(place.name).includes(key),
  );
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "es");
  return [...starts.sort(byName), ...contains.sort(byName)].slice(0, limit);
}
