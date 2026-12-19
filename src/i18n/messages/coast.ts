/**
 * "Mar ahora" / "Coast now": NOAA CO-OPS water levels, tide predictions and
 * coastal weather at Puerto Rico stations. Water level is the height above
 * mean lower low water (MLLW) at that station. Station names are NOAA's own
 * and are shown as published in both languages. No categories such as
 * "high" or "normal": the site describes the readings.
 */
import { defineMessages } from "../define.ts";

export const COAST_MESSAGES = defineMessages({
  es: {
    title: "Mar ahora (NOAA CO-OPS)",
    intro:
      "Nivel del agua en las estaciones de mareas de NOAA en Puerto Rico, en pies sobre el nivel medio de las bajamares más bajas (MLLW), con las próximas mareas pronosticadas por NOAA.",
    loading: "Cargando las lecturas de la costa…",
    loadFailed: "No se pudieron cargar las lecturas de la costa.",
    checking: "Comprobando qué tan reciente es la copia…",
    noCopy: "No hay ninguna copia guardada de las estaciones de la costa.",
    unconfirmed: "No se pudo confirmar el nivel del mar ahora mismo.",
    perLastCopy: (time: string) => ` Lo último guardado es del ${time}.`,
    lastAttemptFailed: (time: string) => ` El último intento de actualización (${time}) falló; se conserva la copia anterior.`,
    retrieved: (time: string) => `Copia obtenida: ${time}.`,
    level: "Nivel del agua",
    feet: (v: string) => `${v} pies MLLW`,
    provisional: "Provisional",
    verified: "Verificado",
    observed: (time: string) => `Medido: ${time}`,
    readingState: {
      CURRENT: "Lectura reciente",
      AGING: "Lectura de hace unas horas",
      STALE: "Sin lectura reciente",
      NO_DATA: "Sin lectura",
    },
    nextHigh: "Próxima pleamar pronosticada",
    nextLow: "Próxima bajamar pronosticada",
    noTide: "Sin pronóstico guardado",
    tideValue: (time: string, v: string) => `${time}, ${v} pies MLLW`,
    tideNote:
      "Las mareas son pronósticos astronómicos de NOAA; el nivel medido puede ser distinto por el viento, la presión o el oleaje.",
    weatherTitle: "Clima costero en San Juan (La Puntilla)",
    airTemp: "Temperatura del aire",
    waterTemp: "Temperatura del agua",
    wind: "Viento",
    gust: (g: string) => `ráfagas de ${g} nudos`,
    windValue: (s: string, dir: string) => `${s} nudos${dir ? ` del ${dir}` : ""}`,
    pressure: "Presión barométrica",
    fahrenheit: (v: string) => `${v} °F`,
    millibars: (v: string) => `${v} mb`,
    noReading: "Sin lectura",
    silent: (n: number) =>
      n === 1
        ? "Otra estación que NOAA lista para Puerto Rico no publicó un nivel de agua reciente:"
        : `Otras ${n} estaciones que NOAA lista para Puerto Rico no publicaron un nivel de agua reciente:`,
    stationLink: "Página de la estación en NOAA",
    source:
      "Fuente: NOAA, National Ocean Service, CO-OPS. Datos de dominio público; NOAA no respalda este sitio. Las lecturas recientes son provisionales y pueden revisarse. Son mediciones, no avisos.",
    notCarried: "Qué no mostramos aquí y dónde consultarlo",
  },
  en: {
    title: "Coast now (NOAA CO-OPS)",
    intro:
      "Water level at NOAA tide stations in Puerto Rico, in feet above mean lower low water (MLLW), with the next tides predicted by NOAA.",
    loading: "Loading the coastal readings…",
    loadFailed: "The coastal readings could not be loaded.",
    checking: "Checking how recent the copy is…",
    noCopy: "There is no saved copy of the coastal stations.",
    unconfirmed: "The sea level right now could not be confirmed.",
    perLastCopy: (time: string) => ` The last saved copy is from ${time}.`,
    lastAttemptFailed: (time: string) => ` The last update attempt (${time}) failed; the previous copy is kept.`,
    retrieved: (time: string) => `Copy retrieved: ${time}.`,
    level: "Water level",
    feet: (v: string) => `${v} ft MLLW`,
    provisional: "Provisional",
    verified: "Verified",
    observed: (time: string) => `Measured: ${time}`,
    readingState: {
      CURRENT: "Recent reading",
      AGING: "Reading from a few hours ago",
      STALE: "No recent reading",
      NO_DATA: "No reading",
    },
    nextHigh: "Next predicted high tide",
    nextLow: "Next predicted low tide",
    noTide: "No saved prediction",
    tideValue: (time: string, v: string) => `${time}, ${v} ft MLLW`,
    tideNote:
      "Tides are NOAA astronomical predictions; the measured level can differ because of wind, pressure or waves.",
    weatherTitle: "Coastal weather at San Juan (La Puntilla)",
    airTemp: "Air temperature",
    waterTemp: "Water temperature",
    wind: "Wind",
    gust: (g: string) => `gusts of ${g} knots`,
    windValue: (s: string, dir: string) => `${s} knots${dir ? ` from the ${dir}` : ""}`,
    pressure: "Barometric pressure",
    fahrenheit: (v: string) => `${v} °F`,
    millibars: (v: string) => `${v} mb`,
    noReading: "No reading",
    silent: (n: number) =>
      n === 1
        ? "One other station NOAA lists for Puerto Rico did not publish a recent water level:"
        : `${n} other stations NOAA lists for Puerto Rico did not publish a recent water level:`,
    stationLink: "Station page at NOAA",
    source:
      "Source: NOAA, National Ocean Service, CO-OPS. Public domain data; NOAA does not endorse this site. Recent readings are provisional and subject to revision. These are measurements, not warnings.",
    notCarried: "What we don't carry here and where to check it",
  },
});
