import { NWS_SNAPSHOT } from "@/data/pr/current";
import { LIVE_ROUTES, isNwsSnapshot, isUsgsSnapshot } from "@/data/pr/liveData";
import { USGS_SNAPSHOT } from "@/data/pr/usgs-built-in";
import { Provenance } from "@/components/explorer/now/Provenance";
import { QuakesSection } from "@/components/explorer/now/QuakesSection";
import { useWaterSnapshot } from "@/components/explorer/useWaterSnapshot";
import { WaterSection } from "@/components/explorer/WaterPanel";
import { useLiveSnapshot, useNow } from "./live";

/**
 * The existing earthquake and water panels (summaries, maps, tables, USGS
 * links) and the live sources' provenance (exact copy times, attributions),
 * loaded only when the reader opens a live pill.
 */
export default function LiveDetails({ which }: { which: "earthquakes" | "water" }) {
  const now = useNow();
  const nws = useLiveSnapshot(NWS_SNAPSHOT, LIVE_ROUTES.nws, isNwsSnapshot);
  const usgs = useLiveSnapshot(USGS_SNAPSHOT, LIVE_ROUTES.earthquakes, isUsgsSnapshot);
  const water = useWaterSnapshot();
  return (
    <>
      {which === "earthquakes" ? (
        <QuakesSection snapshot={usgs.snapshot} now={usgs.settled ? now : null} />
      ) : (
        <WaterSection water={water} now={now} />
      )}
      <Provenance nws={nws.snapshot} usgs={usgs.snapshot} water={water && water !== "error" ? water : null} />
    </>
  );
}
