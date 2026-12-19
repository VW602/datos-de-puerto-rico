/**
 * The 78 municipios as the pages address them: FIPS id, official name and URL
 * slug. Small on purpose (no measures), so every page and the client can use
 * it without loading the Census data.
 */
import { slugify } from "@/lib/slug";
import raw from "./municipios.json";

export type DirectoryEntry = { id: string; name: string; slug: string };

/** Alphabetical, Spanish collation (Añasco before Arecibo). */
export const DIRECTORY: DirectoryEntry[] = (raw as { id: string; name: string }[])
  .map(({ id, name }) => ({ id, name, slug: slugify(name) }))
  .sort((a, b) => a.name.localeCompare(b.name, "es"));

const bySlug = new Map(DIRECTORY.map((entry) => [entry.slug, entry]));
const byId = new Map(DIRECTORY.map((entry) => [entry.id, entry]));

if (bySlug.size !== DIRECTORY.length || byId.size !== DIRECTORY.length)
  throw new Error("Slugs o FIPS de municipios repetidos");

export const entryBySlug = (slug: string): DirectoryEntry | undefined => bySlug.get(slug);
export const entryById = (id: string): DirectoryEntry | undefined => byId.get(id);
