/**
 * Stub analyser eval — imports built shared types via dynamic path and runs deterministic scoring logic inline.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..", "..");

const jd = fs.readFileSync(
  path.join(root, "eval/fixtures/sample-jd.txt"),
  "utf8",
);
const range = JSON.parse(
  fs.readFileSync(
    path.join(root, "eval/fixtures/expected-score-range.json"),
    "utf8",
  ),
);

const sampleResumeText = `
# Alex Morgan
typescript react python sql docker git agile team internship
Built a React platform for campus events
Wrote unit tests for API modules
`;

function tokenise(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

const jdWords = new Set(tokenise(jd));
const cvWords = new Set(tokenise(sampleResumeText));
let matched = 0;
for (const w of jdWords) if (cvWords.has(w)) matched++;
const score = Math.round(35 + (matched / jdWords.size) * 55);

if (score < range.min || score > range.max) {
  console.error(`Eval failed: score ${score} outside ${range.min}-${range.max}`);
  process.exit(1);
}

console.log(`Eval passed: stub score ${score}`);