/**
 * Spanish names for NWS alert types, so the Spanish page never shows a raw
 * English headline. Built from the NWS's own Spanish terms for the product
 * type (Warning → Advertencia, Watch → Vigilancia, Advisory → Aviso,
 * Statement → Declaración, …) and the hazard. The official English name stays
 * the record (and is what the English page shows); a type this table does not
 * know reads as a generic Spanish label, never in English.
 */

/** Product types, longest first so "Local Statement" wins over "Statement". */
const TYPES: [english: string, spanish: string][] = [
  ["Local Statement", "Declaración local"],
  ["Warning", "Advertencia"],
  ["Watch", "Vigilancia"],
  ["Advisory", "Aviso"],
  ["Statement", "Declaración"],
  ["Emergency", "Emergencia"],
  ["Outlook", "Perspectiva"],
  ["Message", "Mensaje"],
  ["Alert", "Alerta"],
  ["Threat", "Amenaza"],
];

/** Hazards, as the words that follow the type ("Advertencia de …"). */
const HAZARDS: Record<string, string> = {
  "Air Quality": "calidad del aire",
  "Beach Hazards": "peligros en las playas",
  "Blowing Dust": "polvo",
  "Brisk Wind": "vientos fuertes para embarcaciones",
  "Child Abduction": "secuestro de menor",
  "Civil Danger": "peligro civil",
  "Civil Emergency": "emergencia civil",
  "Coastal Flood": "inundaciones costeras",
  "Dense Fog": "niebla densa",
  "Dense Smoke": "humo denso",
  Dust: "polvo",
  "Dust Storm": "tormenta de polvo",
  Earthquake: "terremoto",
  Evacuation: "evacuación",
  "Excessive Heat": "calor excesivo",
  "Extreme Heat": "calor extremo",
  "Extreme Wind": "vientos extremos",
  "Fire Weather": "condiciones de incendio",
  "Flash Flood": "inundaciones repentinas",
  Flood: "inundaciones",
  Gale: "vientos de galerna",
  "Hazardous Materials": "materiales peligrosos",
  "Hazardous Seas": "mares peligrosos",
  "Hazardous Weather": "tiempo peligroso",
  Heat: "calor",
  "High Surf": "marejada",
  "High Wind": "vientos fuertes",
  Hurricane: "huracán",
  "Hurricane Force Wind": "vientos con fuerza de huracán",
  Hydrologic: "condiciones hidrológicas",
  "Law Enforcement": "orden público",
  "Local Area Emergency": "emergencia local",
  Marine: "condiciones marinas",
  "Marine Weather": "condiciones marinas",
  "Nuclear Power Plant": "planta nuclear",
  "Radiological Hazard": "peligro radiológico",
  "Red Flag": "bandera roja",
  "Rip Current": "corrientes marinas",
  "Severe Thunderstorm": "tronada severa",
  "Severe Weather": "tiempo severo",
  "Shelter In Place": "permanecer bajo techo",
  "Small Craft": "embarcaciones pequeñas",
  "Special Marine": "condiciones marinas especiales",
  "Storm": "tormenta",
  "Storm Surge": "marejada ciclónica",
  Tornado: "tornado",
  "Tropical Cyclone": "ciclón tropical",
  "Tropical Depression": "depresión tropical",
  "Tropical Storm": "tormenta tropical",
  Tsunami: "tsunami",
  Wind: "viento",
};

/** Whole names whose Spanish is not "type + de + hazard". */
const WHOLE: Record<string, string> = {
  "Special Weather Statement": "Declaración especial del tiempo",
  "Hurricane Local Statement": "Declaración local de huracán",
  "Tropical Cyclone Statement": "Declaración de ciclón tropical",
  "Short Term Forecast": "Pronóstico a corto plazo",
  "Small Craft Advisory": "Aviso para embarcaciones pequeñas",
  "Test": "Prueba",
};

/**
 * The Spanish name of an NWS event type. A type that is not in the tables
 * gets a generic Spanish label built from its product type ("Aviso del NWS"),
 * and anything else (or an empty value) gets `generic`.
 */
export function nwsEventEs(event: string, generic: string): string {
  const name = event.trim();
  if (!name) return generic;
  if (WHOLE[name]) return WHOLE[name];
  for (const [english, spanish] of TYPES) {
    if (name === english) return spanish;
    if (!name.endsWith(` ${english}`)) continue;
    const hazard = name.slice(0, -english.length - 1);
    const words = HAZARDS[hazard];
    if (words) return `${spanish} de ${words}`;
    return `${spanish} del NWS`;
  }
  return generic;
}
