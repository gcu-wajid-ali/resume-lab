import type { Profile, Resume, ResumeSection } from "@resume-lab/shared";
import { generatedContactLine } from "@resume-lab/shared";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function sameText(a: unknown, b: unknown): boolean {
  return text(a).trim() === text(b).trim();
}

function sameList(a: unknown, b: unknown): boolean {
  const left = Array.isArray(a) ? a.map((item) => text(item)) : [];
  const right = Array.isArray(b) ? b.map((item) => text(item)) : [];
  return left.length === right.length && left.every((item, i) => item === right[i]);
}

/** Keep a CV value when it no longer matches the previous profile value. */
function syncScalar(cvValue: unknown, oldValue: unknown, newValue: unknown): string {
  return sameText(cvValue, oldValue) ? text(newValue) : text(cvValue);
}

function itemLines(item: Record<string, unknown>, kind: "education" | "other"): string[] {
  if (kind === "education") {
    const highlights = item.highlights;
    const bullets = item.bullets;
    if (Array.isArray(bullets) && bullets.length > 0) {
      return bullets.map((line) => text(line));
    }
    if (Array.isArray(highlights)) return highlights.map((line) => text(line));
    return [];
  }
  const bullets = item.bullets;
  return Array.isArray(bullets) ? bullets.map((line) => text(line)) : [];
}

function syncHeader(
  content: Record<string, unknown>,
  oldProfile: Profile,
  newProfile: Profile,
): Record<string, unknown> {
  const oldId = oldProfile.identity;
  const newId = newProfile.identity;
  const next = { ...content };

  next.fullName = syncScalar(content.fullName, oldId.fullName, newId.fullName);
  next.email = syncScalar(content.email, oldId.email, newId.email);
  next.phone = syncScalar(content.phone, oldId.phone ?? "", newId.phone ?? "");
  next.location = syncScalar(content.location, oldId.location ?? "", newId.location ?? "");
  next.linkedIn = syncScalar(content.linkedIn, oldId.linkedIn ?? "", newId.linkedIn ?? "");
  next.portfolio = syncScalar(
    content.portfolio,
    oldId.portfolio ?? "",
    newId.portfolio ?? "",
  );

  const oldGenerated = generatedContactLine({
    email: oldId.email,
    phone: oldId.phone ?? "",
    location: oldId.location ?? "",
  });
  const cvContact = text(content.contact).trim();
  if (!cvContact || cvContact === oldGenerated) {
    next.contact = generatedContactLine(next);
  }

  return next;
}

function syncCopiedItem(
  cvItem: Record<string, unknown>,
  oldItem: Record<string, unknown>,
  newItem: Record<string, unknown>,
  fields: string[],
  lineKind: "education" | "other",
): Record<string, unknown> {
  const next = { ...cvItem };
  for (const field of fields) {
    next[field] = syncScalar(cvItem[field], oldItem[field], newItem[field]);
  }

  const cvLines = itemLines(cvItem, lineKind);
  const oldLines =
    lineKind === "education"
      ? (Array.isArray(oldItem.highlights) ? oldItem.highlights : []).map((line) => text(line))
      : (Array.isArray(oldItem.bullets) ? oldItem.bullets : []).map((line) => text(line));
  const newLines =
    lineKind === "education"
      ? (Array.isArray(newItem.highlights) ? newItem.highlights : []).map((line) => text(line))
      : (Array.isArray(newItem.bullets) ? newItem.bullets : []).map((line) => text(line));

  if (sameList(cvLines, oldLines)) {
    if (lineKind === "education") {
      next.highlights = newLines;
      if (Array.isArray(cvItem.bullets)) next.bullets = newLines;
    } else {
      next.bullets = newLines;
    }
  }

  return next;
}

function syncItemSection(
  section: ResumeSection,
  oldItems: Array<Record<string, unknown>>,
  newItems: Array<Record<string, unknown>>,
  fields: string[],
  lineKind: "education" | "other",
): ResumeSection {
  const content = { ...(section.content as Record<string, unknown>) };
  const cvItems = Array.isArray(content.items)
    ? (content.items as Array<Record<string, unknown>>)
    : [];
  const oldById = new Map(oldItems.map((item) => [text(item.id), item]));
  const newById = new Map(newItems.map((item) => [text(item.id), item]));

  content.items = cvItems.map((cvItem) => {
    const id = text(cvItem.id);
    if (!id) return cvItem;
    const oldItem = oldById.get(id);
    const newItem = newById.get(id);
    if (!oldItem || !newItem) return cvItem;
    return syncCopiedItem(cvItem, oldItem, newItem, fields, lineKind);
  });

  return { ...section, content };
}

/**
 * Copy profile fields onto an existing CV when the CV still holds the previous
 * profile value. Studio-only edits, custom sections, and unmatched CV items stay.
 */
export function syncResumeFromProfile(
  resume: Resume,
  oldProfile: Profile,
  newProfile: Profile,
): Resume {
  const sections = resume.sections.map((section) => {
    if (section.type === "header") {
      return {
        ...section,
        content: syncHeader(
          { ...(section.content as Record<string, unknown>) },
          oldProfile,
          newProfile,
        ),
      };
    }
    if (section.type === "education") {
      return syncItemSection(
        section,
        oldProfile.education as unknown as Array<Record<string, unknown>>,
        newProfile.education as unknown as Array<Record<string, unknown>>,
        ["institution", "degree", "field", "startYear", "endYear", "grade"],
        "education",
      );
    }
    if (section.type === "experience") {
      return syncItemSection(
        section,
        oldProfile.experience as unknown as Array<Record<string, unknown>>,
        newProfile.experience as unknown as Array<Record<string, unknown>>,
        ["organisation", "role", "location", "startDate", "endDate"],
        "other",
      );
    }
    if (section.type === "projects") {
      return syncItemSection(
        section,
        oldProfile.projects as unknown as Array<Record<string, unknown>>,
        newProfile.projects as unknown as Array<Record<string, unknown>>,
        ["name", "role", "url", "startDate", "endDate", "description"],
        "other",
      );
    }
    return section;
  });

  return { ...resume, sections };
}
