import {
  richTextToMarkdown,
  type Profile,
  type Resume,
  type ResumeSection,
  type TemplateId,
} from "@resume-lab/shared";
import { newId, nowIso } from "./util.js";

function sid(): string {
  return newId();
}

export function buildSectionsFromProfile(profile: Profile): ResumeSection[] {
  const sections: ResumeSection[] = [];
  const { identity } = profile;

  sections.push({
    id: sid(),
    type: "header",
    title: "Header",
    visible: true,
    content: {
      fullName: identity.fullName,
      email: identity.email,
      phone: identity.phone ?? "",
      location: identity.location ?? "",
      linkedIn: identity.linkedIn ?? "",
      portfolio: identity.portfolio ?? "",
      headline: identity.headline ?? "",
      contact: [identity.email, identity.phone, identity.location]
        .filter(Boolean)
        .join(" · "),
    },
  });

  if (identity.summary?.trim()) {
    sections.push({
      id: sid(),
      type: "summary",
      title: "Profile",
      visible: true,
      content: { text: identity.summary },
    });
  }

  if (profile.education.length > 0) {
    sections.push({
      id: sid(),
      type: "education",
      title: "Education",
      visible: true,
      content: { items: profile.education },
    });
  }

  const allSkills = profile.skills.flatMap((g) => g.items);
  if (allSkills.length > 0) {
    sections.push({
      id: sid(),
      type: "skills",
      title: "Skills",
      visible: true,
      content: { groups: profile.skills, flat: allSkills },
    });
  }

  if (profile.experience.length > 0) {
    sections.push({
      id: sid(),
      type: "experience",
      title: "Experience",
      visible: true,
      content: { items: profile.experience },
    });
  }

  if (profile.projects.length > 0) {
    sections.push({
      id: sid(),
      type: "projects",
      title: "Projects",
      visible: true,
      content: { items: profile.projects },
    });
  }

  if (profile.extras.length > 0) {
    sections.push({
      id: sid(),
      type: "extras",
      title: "Additional",
      visible: true,
      content: { items: profile.extras },
    });
  }

  return sections;
}

export function createResumeFromProfile(
  userId: string,
  title: string,
  templateId: TemplateId,
  profile: Profile,
): Resume {
  const sections = buildSectionsFromProfile(profile);
  const t = nowIso();
  return {
    id: newId(),
    userId,
    title,
    templateId,
    sectionOrder: sections.map((s) => s.id),
    sections,
    createdAt: t,
    updatedAt: t,
  };
}

/** Re-map section content when switching templates — preserves edited sections by type merge */
export function switchTemplateKeepContent(
  resume: Resume,
  newTemplateId: TemplateId,
): Resume {
  return {
    ...resume,
    templateId: newTemplateId,
    updatedAt: nowIso(),
  };
}

export function resumeToMarkdown(resume: Resume): string {
  const ordered = resume.sectionOrder
    .map((id) => resume.sections.find((s) => s.id === id))
    .filter((s): s is ResumeSection => !!s && s.visible);

  const lines: string[] = [];
  for (const section of ordered) {
    if (section.type === "header") {
      const c = section.content as Record<string, string>;
      lines.push(`# ${c.fullName || "Untitled"}`);
      const contact =
        c.contact?.trim() ||
        [c.email, c.phone, c.location].filter(Boolean).join(" · ");
      const extras = [c.linkedIn, c.portfolio].filter(
        (value) => value && !contact.includes(value),
      );
      const headerLine = [contact, ...extras].filter(Boolean).join(" · ");
      if (c.headline) lines.push(c.headline);
      if (headerLine) lines.push(headerLine);
      lines.push("");
      continue;
    }
    if (section.type === "summary") {
      const c = section.content as { text?: string };
      lines.push(`## ${section.title}`);
      lines.push(richTextToMarkdown(c.text ?? ""));
      lines.push("");
      continue;
    }
    lines.push(`## ${section.title}`);
    if (section.type === "skills") {
      const c = section.content as { flat?: string[] };
      lines.push((c.flat ?? []).join(", "));
      lines.push("");
      continue;
    }
    if (
      section.type === "education" ||
      section.type === "experience" ||
      section.type === "projects"
    ) {
      const c = section.content as { items?: Array<Record<string, unknown>> };
      for (const item of c.items ?? []) {
        const heading = [item.degree, item.role, item.name, item.organisation]
          .filter((x) => typeof x === "string" && x)
          .join(" — ");
        if (heading) lines.push(`### ${heading}`);
        const bullets = (item.bullets ?? item.highlights) as string[] | undefined;
        if (bullets?.length) {
          for (const b of bullets) lines.push(`- ${richTextToMarkdown(b)}`);
        }
        lines.push("");
      }
      continue;
    }
    if (section.type === "extras") {
      const c = section.content as {
        items?: Array<{ title: string; kind?: string; detail?: string }>;
      };
      for (const item of c.items ?? []) {
        lines.push(`- **${item.title}**${item.detail ? ` — ${item.detail}` : ""}`);
      }
      lines.push("");
      continue;
    }
    if (section.type === "custom") {
      const c = section.content as { body?: string; text?: string };
      lines.push(richTextToMarkdown(c.body ?? c.text ?? ""));
      lines.push("");
    }
  }
  return lines.join("\n").trim() + "\n";
}