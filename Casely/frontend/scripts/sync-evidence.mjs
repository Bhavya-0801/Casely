// Regenerates lib/evidence-text.ts from data/operation_silent_ledger/documents.
// Run after editing any source document: npm run sync:evidence
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../../data/operation_silent_ledger/documents/", import.meta.url).pathname;
const out = {};
for (const f of readdirSync(dir).sort()) {
  out[f] = readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "").trim();
}
writeFileSync(
  new URL("../lib/evidence-text.ts", import.meta.url),
  `// Generated from data/operation_silent_ledger/documents. Edit the source files, not this one.\n\nexport const EVIDENCE_TEXT: Record<string, string> = ${JSON.stringify(out, null, 2)};\n`,
);
console.log(`Wrote ${Object.keys(out).length} documents.`);
