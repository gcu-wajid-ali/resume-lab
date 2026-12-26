import { richTextToPlain, type AnalysisResult, type Resume } from "@resume-lab/shared";
import { AI_SYSTEM, groqComplete, hasLlmKey } from "./ai.js";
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
  const explanation = jdKeywords.length
    ? `Keyword overlap: ${matchedKeywords.length} of ${jdKeywords.length} job-description terms appear in this CV.`
    : "Keyword overlap could not find usable terms in the job description.";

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
    explanation,
    matchedKeywords,
    missingKeywords,
    strengths,
    gaps,
    bulletSuggestions,
  };
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? trimmed).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

function asStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);
  return items.length ? items : undefined;
}

function parseLlmAnalysis(raw: string): {
  score: number;
  explanation: string;
  strengths?: string[];
  gaps?: string[];
} | null {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  const scoreNum =
    typeof obj.score === "number"
      ? obj.score
      : typeof obj.score === "string"
        ? Number(obj.score)
        : NaN;
  const explanation =
    typeof obj.explanation === "string" ? obj.explanation.trim() : "";
  if (!Number.isFinite(scoreNum) || !explanation) return null;
  return {
    score: Math.max(0, Math.min(100, Math.round(scoreNum))),
    explanation,
    strengths: asStringList(obj.strengths),
    gaps: asStringList(obj.gaps),
  };
}

export async function analyseResumeAgainstJdWithLlm(
  resume: Resume,
  jobDescription: string,
  apiKey: string | undefined,
  model: string,
): Promise<AnalysisResult> {
  const fallback = analyseResumeAgainstJd(resume, jobDescription);
  if (!hasLlmKey(apiKey, model)) return fallback;

  try {
    const cvText = resumeToMarkdown(resume);
    const raw = await groqComplete(
      apiKey,
      model,
      AI_SYSTEM.analyse,
      `CV:\n${cvText}\n\nJob description:\n${jobDescription}`,
    );
    const parsed = parseLlmAnalysis(raw);
    if (!parsed) return fallback;
    return {
      ...fallback,
      score: parsed.score,
      explanation: parsed.explanation,
      strengths: parsed.strengths ?? fallback.strengths,
      gaps: parsed.gaps ?? fallback.gaps,
    };
  } catch {
    return fallback;
  }
}