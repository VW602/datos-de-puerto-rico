/**
 * DATA GENERATE (offline): writes src/data/pr/data-facts.generated.json, the
 * few dates the interface words come from (the BLS reference month and its
 * status, the USAspending fiscal year). Interface text reads these, so a page
 * never has to load the BLS or USAspending files just to name a month.
 * Runs with data:registry:generate (after any data update) and in data:check.
 *
 *   node scripts/build/data-facts.ts           write
 *   node scripts/build/data-facts.ts --check   fail if the committed file differs
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
export const DATA_FACTS_OUTPUT = "src/data/pr/data-facts.generated.json";

export function buildDataFacts(root = ROOT): string {
  const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));
  const laus = read("data/generated/bls-laus.json");
  const funds = read("data/generated/usaspending-pr.json");
  const facts = {
    generated: "GENERADO por scripts/build/data-facts.ts. NO EDITAR A MANO.",
    lausLatest: laus.latest as string,
    lausLatestPreliminary: (laus.preliminary as string[]).includes(laus.latest),
    lausRetrievedAt: laus.source.retrievedAt as string,
    fundsFiscalYear: funds.fiscalYear as number,
  };
  return `${JSON.stringify(facts, null, 2)}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const content = buildDataFacts();
  const target = join(ROOT, DATA_FACTS_OUTPUT);
  const current = existsSync(target) ? readFileSync(target, "utf8") : null;
  if (current === content) console.log("Sin cambios.");
  else if (process.argv.includes("--check")) {
    console.error(`Desactualizado: ${DATA_FACTS_OUTPUT} (corre npm run data:registry:generate)`);
    process.exit(1);
  } else {
    writeFileSync(target, content);
    console.log(`Escrito ${DATA_FACTS_OUTPUT}.`);
  }
}
