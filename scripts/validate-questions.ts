import fs from "node:fs";
import path from "node:path";
import { DOMAIN_DEFINITIONS } from "../src/lib/domains";

export interface SeedQuestion {
  questionText: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
}

const VALID_DIFFICULTIES = new Set(["Easy", "Medium", "Hard"]);

function main() {
  const dataDir = path.join(process.cwd(), "prisma", "seed-data");
  let totalQuestions = 0;
  let hasError = false;

  for (const domain of DOMAIN_DEFINITIONS) {
    const filePath = path.join(dataDir, `${domain.slug}.json`);
    if (!fs.existsSync(filePath)) {
      console.error(`[MISSING] ${domain.slug}.json not found`);
      hasError = true;
      continue;
    }

    let items: SeedQuestion[];
    try {
      items = JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (err) {
      console.error(`[JSON ERROR] ${domain.slug}.json: ${(err as Error).message}`);
      hasError = true;
      continue;
    }

    if (!Array.isArray(items)) {
      console.error(`[FORMAT ERROR] ${domain.slug}.json is not an array`);
      hasError = true;
      continue;
    }

    if (items.length !== 200) {
      console.error(`[COUNT ERROR] ${domain.slug}.json has ${items.length} questions (expected 200)`);
      hasError = true;
    }

    const seenTexts = new Set<string>();
    const counts = { Easy: 0, Medium: 0, Hard: 0 };

    items.forEach((q, idx) => {
      const prefix = `${domain.slug}[${idx}]`;
      if (typeof q.questionText !== "string" || q.questionText.trim().length < 15) {
        console.error(`[INVALID] ${prefix}: questionText too short`);
        hasError = true;
      } else {
        const norm = q.questionText.trim().toLowerCase().replace(/\s+/g, " ");
        if (seenTexts.has(norm)) {
          console.error(`[DUPLICATE] ${prefix}: "${q.questionText.slice(0, 70)}..."`);
          hasError = true;
        }
        seenTexts.add(norm);
      }

      if (!Array.isArray(q.options) || q.options.length !== 4) {
        console.error(`[INVALID] ${prefix}: options must be length 4`);
        hasError = true;
      } else {
        const optSet = new Set(q.options.map((o) => String(o).trim().toLowerCase()));
        if (q.options.some((o) => typeof o !== "string" || o.trim().length === 0) || optSet.size !== 4) {
          console.error(`[INVALID] ${prefix}: options must be 4 distinct non-empty strings`);
          hasError = true;
        }
      }

      if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
        console.error(`[INVALID] ${prefix}: correctIndex must be 0..3`);
        hasError = true;
      }

      if (typeof q.explanation !== "string" || q.explanation.trim().length < 15) {
        console.error(`[INVALID] ${prefix}: explanation too short`);
        hasError = true;
      }

      if (!VALID_DIFFICULTIES.has(q.difficulty)) {
        console.error(`[INVALID] ${prefix}: invalid difficulty "${q.difficulty}"`);
        hasError = true;
      } else {
        counts[q.difficulty]++;
      }

      if (typeof q.topic !== "string" || q.topic.trim().length < 2) {
        console.error(`[INVALID] ${prefix}: topic missing`);
        hasError = true;
      }
    });

    totalQuestions += items.length;
    console.log(
      `${domain.name.padEnd(20)} | ${String(items.length).padStart(3)}/200 | Easy:${String(counts.Easy).padStart(3)} Med:${String(counts.Medium).padStart(3)} Hard:${String(counts.Hard).padStart(3)}`
    );
  }

  console.log(`\nTotal questions across ${DOMAIN_DEFINITIONS.length} domains: ${totalQuestions}`);
  if (hasError || totalQuestions !== 3200) {
    process.exit(1);
  }
  console.log("ALL 3,200 QUESTIONS VALIDATED SUCCESSFULLY.");
}

main();
