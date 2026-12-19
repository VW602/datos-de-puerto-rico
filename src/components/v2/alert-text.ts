/** How the alert strip words an NWS alert in each language. */
import type { Alert } from "@/data/pr/current";
import { DIRECTORY } from "@/data/pr/directory";
import type { Locale } from "@/i18n/locale";
import { V2_MESSAGES } from "@/i18n/messages/v2";
import { nwsEventEs } from "@/i18n/nws-events";

/** The NWS office that issues Puerto Rico's alerts. */
export const NWS_SAN_JUAN = "https://www.weather.gov/sju/";
const NAMES = new Map(DIRECTORY.map((entry) => [entry.id, entry.name]));

/** The event's name for this page: Spanish on the Spanish page, the official NWS name in English. */
export function alertEventName(alert: Alert, locale: Locale): string {
  const generic = V2_MESSAGES[locale].alerts.genericEvent;
  return locale === "es" ? nwsEventEs(alert.event, generic) : alert.event || generic;
}

/** Where an alert applies, in the page's language. Spanish never quotes the NWS's English zone text. */
export function alertWhere(alert: Alert, locale: Locale): string {
  const t = V2_MESSAGES[locale].alerts;
  if (alert.geography === "PUERTO_RICO") return t.allPuertoRico;
  if (alert.geography === "MUNICIPIOS") {
    const names = alert.municipios.map((id) => NAMES.get(id) ?? id);
    return names.length > 3 ? t.municipios(names.length) : names.join(", ");
  }
  return locale === "en" && alert.areaDesc ? alert.areaDesc : t.zone;
}
