import { Search } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { DIRECTORY, entryById } from "@/data/pr/directory";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { searchPlaces } from "@/lib/search";
import { pagePath } from "@/lib/seo";
import { QUICK_PICKS } from "./home-model";


/**
 * Accent-insensitive search over the 78 municipios. Results are real links to
 * the municipio pages; ↓ moves from the field into them, ↑/↓ between them,
 * Esc back to the field. The count is announced politely.
 */
export function SearchBox({ locale, quick = true }: { locale: Locale; quick?: boolean }) {
  const t = V2_MESSAGES[locale].search;
  const [query, setQuery] = useState("");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const results = searchPlaces(DIRECTORY, query, 8);
  const open = query.trim().length > 0;

  const links = () => [...(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      links()[0]?.focus();
    } else if (event.key === "Escape") setQuery("");
  };
  const onListKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const all = links();
    const at = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      all[Math.min(at + 1, all.length - 1)]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (at <= 0) input.current?.focus();
      else all[at - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      input.current?.focus();
    }
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-q`} className="sr-only">
        {t.label}
      </label>
      <div className="flex h-12 items-center gap-2 rounded-2xl border border-card-line bg-card px-4 shadow-[var(--shadow-card)] focus-within:border-blue">
        <Search className="size-[18px] shrink-0 text-ink-3" aria-hidden="true" />
        <input
          ref={input}
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onInputKey}
          placeholder={t.placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-controls={open ? `${id}-results` : undefined}
          aria-describedby={`${id}-count`}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
        />
      </div>
      <p id={`${id}-count`} className="sr-only" aria-live="polite">
        {open ? (results.length ? t.results(results.length) : t.none) : ""}
      </p>
      {open && (
        <ul
          ref={list}
          id={`${id}-results`}
          onKeyDown={onListKey}
          className="absolute inset-x-0 top-[52px] z-20 overflow-hidden rounded-2xl border border-card-line bg-card py-1 shadow-[var(--shadow-float)]"
        >
          {results.length ? (
            results.map((entry) => (
              <li key={entry.id}>
                <a
                  href={pagePath(locale, { kind: "profile", slug: entry.slug })}
                  className="flex min-h-11 items-center px-4 text-[15px] font-medium text-ink hover:bg-chip focus:bg-chip focus:outline-none"
                >
                  {entry.name}
                </a>
              </li>
            ))
          ) : (
            <li className="px-4 py-3 text-[14px] text-ink-3">{t.none}</li>
          )}
        </ul>
      )}
      {quick && (
        <nav aria-label={t.quick} className="chip-scroll -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          {QUICK_PICKS.map((fips) => {
            const entry = entryById(fips)!;
            return (
              <a
                key={fips}
                href={pagePath(locale, { kind: "profile", slug: entry.slug })}
                className="flex min-h-9 shrink-0 items-center rounded-full border border-card-line bg-card px-3.5 text-[13px] font-semibold text-ink-2 hover:border-blue hover:text-blue"
              >
                {entry.name}
              </a>
            );
          })}
        </nav>
      )}
    </div>
  );
}
