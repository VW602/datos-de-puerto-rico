import type { ReactNode } from "react";
import { SiteHeader } from "@/components/v2/SiteHeader";
import { useLocale } from "@/i18n/context";

/** The v2 header and a centered message, for pages outside the main views (errors). */
export function SitePage({ children }: { children: ReactNode }) {
  const locale = useLocale();
  return (
    <div className="flex min-h-dvh flex-col bg-app text-ink">
      <SiteHeader locale={locale} page={{ kind: "home" }} />
      <main id="contenido" className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start gap-3 px-4 py-10">
        {children}
      </main>
    </div>
  );
}
