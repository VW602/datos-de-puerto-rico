/**
 * "Qué no mostramos aquí y dónde consultarlo" / "What we don't carry here and
 * where to check it": sources people ask about that the site does not carry
 * under its source and license rules, each with a plain reason and a link to
 * the official page. The site never fetches, copies or mirrors these sources.
 */
import { defineMessages } from "../define.ts";

export const NOT_CARRIED_MESSAGES = defineMessages({
  es: {
    title: "Qué no mostramos aquí y dónde consultarlo",
    intro:
      "Estos datos se consultan mucho en Puerto Rico, pero no cumplen las reglas de fuentes y licencias de este sitio: fuente primaria, permiso de redistribución por escrito y costo cero. No los copiamos ni los extraemos; cada uno enlaza a su página oficial.",
    items: {
      power: {
        name: "Apagones y generación (LUMA Energy y Genera PR)",
        reason:
          "No hay una API pública documentada con permiso de redistribución por escrito, y sus términos de uso prohíben la extracción automatizada de datos.",
        links: [
          { label: "Mapa de averías de LUMA", href: "https://miluma.lumapr.com/outages/outageMap" },
          { label: "Genera PR", href: "https://genera-pr.com/" },
        ],
      },
      waves: {
        name: "Boyas de oleaje (CariCOOS)",
        reason:
          "Es una red operada por la Universidad de Puerto Rico, y su aviso legal no da un permiso abierto para que terceros republicen los datos.",
        links: [{ label: "CariCOOS", href: "https://www.caricoos.org/" }],
      },
      air: {
        name: "Calidad del aire y polvo del Sahara (EPA AirNow)",
        reason:
          "Los monitores de Puerto Rico publican lecturas por hora de forma intermitente, y los datos son de agencias locales, no de dominio público federal.",
        links: [{ label: "AirNow", href: "https://www.airnow.gov/" }],
      },
      reservoirs: {
        name: "Embalses (AAA)",
        reason:
          "La AAA los publica como imágenes de gráficas con términos restrictivos. La elevación oficial de 28 estaciones de embalses y lagos, incluidos Carraízo y La Plata, ya aparece aquí por medio del USGS en Agua.",
        links: [
          { label: "Agua (USGS), en la página principal", href: "/" },
          { label: "AAA", href: "https://www.acueductospr.com/" },
        ],
      },
    },
    external: "(abre otro sitio)",
  },
  en: {
    title: "What we don't carry here and where to check it",
    intro:
      "People in Puerto Rico look up these data a lot, but they don't meet this site's source and license rules: a primary source, written permission to redistribute, and zero cost. We don't copy or extract them; each one links to its official page.",
    items: {
      power: {
        name: "Power outages and generation (LUMA Energy and Genera PR)",
        reason:
          "There is no documented public API with written permission to redistribute, and their terms of use prohibit automated data extraction.",
        links: [
          { label: "LUMA outage map", href: "https://miluma.lumapr.com/outages/outageMap" },
          { label: "Genera PR", href: "https://genera-pr.com/" },
        ],
      },
      waves: {
        name: "Wave buoys (CariCOOS)",
        reason:
          "It is a network run by the University of Puerto Rico, and its legal notice gives no open permission for third parties to republish the data.",
        links: [{ label: "CariCOOS", href: "https://www.caricoos.org/" }],
      },
      air: {
        name: "Air quality and Saharan dust (EPA AirNow)",
        reason:
          "Puerto Rico's monitors publish hourly readings only intermittently, and the data belong to local agencies, not to the federal public domain.",
        links: [{ label: "AirNow", href: "https://www.airnow.gov/" }],
      },
      reservoirs: {
        name: "Reservoirs (PRASA)",
        reason:
          "PRASA publishes them as chart images under restrictive terms. The official elevation of 28 reservoir and lake stations, including Carraízo and La Plata, is already shown here through USGS under Water.",
        links: [
          { label: "Water (USGS), on the home page", href: "/en/" },
          { label: "PRASA", href: "https://www.acueductospr.com/" },
        ],
      },
    },
    external: "(opens another site)",
  },
});
