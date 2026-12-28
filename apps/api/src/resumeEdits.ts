import { sanitizeRichText, type Resume } from "@resume-lab/shared";

/** A studio field that an AI suggestion may overwrite. */
export type AiEditTarget =
  | { kind: "summaryText" }
  | { kind: "customBody" }
  | { kind: "bullet"; itemIndex: number; bulletIndex: number };

const BULLET_FIELD_RE = /^bullet:(\d{1,4}):(\d{1,4})$/;

/**
 * Parses a studio field id: `summaryText`, `customBody`, or `bullet:<item>:<bullet>`.
 * Returns null for any other value so callers can reject it.
 */
export function parseAiEditTarget(field: string): AiEditTarget | null {
  if (field === "summaryText" || field === "customBody") return { kind: field };
  const match = BULLET_FIELD_RE.exec(field);
  if (!match) return null;
  return { kind: "bullet", itemIndex: Number(match[1]), bulletIndex: Number(match[2]) };
}

/**
 * Replaces one bullet in place. Items list their lines in `bullets`, or in
 * `highlights` when `bullets` is absent, matching how the preview and analyser index them.
 */
function replaceBullet(
  items: unknown,
  itemIndex: number,
  bulletIndex: number,
  value: string,
): unknown[] | null {
  if (!Array.isArray(items)) return null;
  const item = items[itemIndex] as Record<string, unknown> | undefined;
  if (!item || typeof item !== "object") return null;
  const key = item.bullets != null ? "bullets" : "highlights";
  const lines = item[key];
  if (!Array.isArray(lines) || bulletIndex >= lines.length) return null;
  const nextLines = [...lines];
  nextLines[bulletIndex] = value;
  const nextItems = [...items];
  nextItems[itemIndex] = { ...item, [key]: nextLines };
  return nextItems;
}

/**
 * Applies sanitised text to one field of one section.
 * Returns null when the section or the target field does not exist.
 */
export function applyResumeEdit(
  resume: Resume,
  sectionId: string,
  target: AiEditTarget,
  value: string,
): Resume | null {
  const index = resume.sections.findIndex((s) => s.id === sectionId);
  if (index === -1) return null;
  const section = resume.sections[index];
  const clean = sanitizeRichText(value);
  let content: Record<string, unknown>;

  if (target.kind === "summaryText") {
    if (section.type !== "summary") return null;
    content = { ...section.content, text: clean };
  } else if (target.kind === "customBody") {
    if (section.type !== "custom") return null;
    content = { ...section.content, body: clean };
  } else {
    const items = replaceBullet(
      (section.content as { items?: unknown }).items,
      target.itemIndex,
      target.bulletIndex,
      clean,
    );
    if (!items) return null;
    content = { ...section.content, items };
  }

  const sections = [...resume.sections];
  sections[index] = { ...section, content } as Resume["sections"][number];
  return { ...resume, sections };
}

/**
 * Decodes the analyser's bullet index (`itemIndex * 100 + bulletIndex`).
 */
export function bulletTargetFromAnalysisIndex(encoded: number): AiEditTarget {
  return {
    kind: "bullet",
    itemIndex: Math.floor(encoded / 100),
    bulletIndex: encoded % 100,
  };
}
