import { richTextToPlain, type AnalysisResult, type Resume } from "@resume-lab/shared";
import { resumeToMarkdown } from "./resumeBuilder.js";

const STOP = new Set(
  "a an the and or for to of in on at with by from as is are was were be been being this that these those it its you your we our they their will can may should have has had not".split(
    " ",
  ),
);

function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

function uniqueKeywords(words: string[]): string[] {
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([w]) => w);
}

function collectBullets(resume: Resume): Array<{ sectionId: string; index: number; text: string }> {
  const out: Array<{ sectionId: string; index: number; text: string }> = [];
  for (const section of resume.sections) {
    if (!["experience", "projects", "education"].includes(section.type)) continue;
    const c = section.content as { items?: Array<{ bullets?: string[]; highlights?: string[] }> };
    (c.items ?? []).forEach((item, itemIdx) => {
      const bullets = item.bullets ?? item.highlights ?? [];
      bullets.forEach((text, index) => {
        out.push({
          sectionId: section.id,
          index: itemIdx * 100 + index,
          text: richTextToPlain(text),
        });
      });
    });
  }
  return out;
}

export function analyseResumeAgainstJd(
  resume: Resume,
  jobDescription: string,
): AnalysisResult {
  const cvText = resumeToMarkdown(resume);
  const jdKeywords = uniqueKeywords(tokenise(jobDescription));
  const cvWords = new Set(tokenise(cvText));

  const matchedKeywords = jdKeywords.filter((k) => cvWords.has(k));
  const missingKeywords = jdKeywords.filter((k) => !cvWords.has(k)).slice(0, 15);

  const coverage = jdKeywords.length
    ? matchedKeywords.length / jdKeywords.length
    : 0;
  const score = Math.round(Math.min(100, 35 + coverage * 55 + Math.min(matchedKeywords.length, 10)));

  const strengths: string[] = [];
  if (matchedKeywords.length >= 5) {
    strengths.push(
      `Strong overlap on ${matchedKeywords.slice(0, 5).join(", ")}.`,
    );
  } else if (matchedKeywords.length > 0) {
    strengths.push(`Some alignment on ${matchedKeywords.join(", ")}.`);
  }
  if (cvText.toLowerCase().includes("team")) {
    strengths.push("Evidence of collaborative or team-based work.");
  }

  const gaps: string[] = [];
  if (missingKeywords.length) {
    gaps.push(
      `Consider weaving in: ${missingKeywords.slice(0, 6).join(", ")}.`,
    );
  }
  if (!cvText.toLowerCase().includes("lead")) {
    gaps.push("Add clearer ownership or leadership signals where appropriate.");
  }

  const bulletSuggestions = collectBullets(resume)
    .slice(0, 5)
    .map((b) => {
      const kw = missingKeywords[0] ?? "impact";
      const suggested = b.text.replace(/\.$/, "") + `, demonstrating ${kw}.`;
      return {
        sectionId: b.sectionId,
        bulletIndex: b.index,
        original: b.text,
        suggested,
      };
    });

  return {
    score,
    matchedKeywords,
    missingKeywords,
    strengths,
    gaps,
    bulletSuggestions,
  };
}