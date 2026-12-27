import { z } from "zod";

export const templateIds = [
  "classic",
  "compact",
  "modern",
  "sidebar",
  "timeline",
  "academic",
  "banner",
  "split",
  "mono",
  "editorial",
  "minimal",
  "ledger",
  "pills",
  "swiss",
  "folio",
] as const;

export type TemplateId = (typeof templateIds)[number];

export const TemplateIdSchema = z.enum(templateIds);

export const IdentitySchema = z.object({
  fullName: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().optional(),
  location: z.string().optional(),
  linkedIn: z.string().optional(),
  portfolio: z.string().optional(),
  headline: z.string().optional(),
  summary: z.string().optional(),
});

export const EducationItemSchema = z.object({
  id: z.string(),
  institution: z.string(),
  degree: z.string(),
  field: z.string().optional(),
  startYear: z.string().optional(),
  endYear: z.string().optional(),
  grade: z.string().optional(),
  highlights: z.array(z.string()).default([]),
});

export const SkillGroupSchema = z.object({
  id: z.string(),
  category: z.string(),
  items: z.array(z.string()),
});

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string().optional(),
  url: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  description: z.string().optional(),
  bullets: z.array(z.string()).default([]),
});

export const ExperienceItemSchema = z.object({
  id: z.string(),
  organisation: z.string(),
  role: z.string(),
  location: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  bullets: z.array(z.string()).default([]),
});

export const ExtraItemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  detail: z.string().optional(),
  year: z.string().optional(),
});

export const ProfileSchema = z.object({
  identity: IdentitySchema,
  education: z.array(EducationItemSchema).default([]),
  skills: z.array(SkillGroupSchema).default([]),
  projects: z.array(ProjectSchema).default([]),
  experience: z.array(ExperienceItemSchema).default([]),
  extras: z.array(ExtraItemSchema).default([]),
  onboardingStep: z.number().int().min(0).max(6).default(0),
  onboardingComplete: z.boolean().default(false),
});

export type Profile = z.infer<typeof ProfileSchema>;

export const ResumeSectionSchema = z.object({
  id: z.string(),
  type: z.enum([
    "header",
    "summary",
    "education",
    "skills",
    "projects",
    "experience",
    "extras",
    "custom",
  ]),
  title: z.string(),
  visible: z.boolean().default(true),
  content: z.record(z.unknown()).default({}),
});

export type ResumeSection = z.infer<typeof ResumeSectionSchema>;

export const ResumeSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string(),
  templateId: TemplateIdSchema,
  sectionOrder: z.array(z.string()),
  sections: z.array(ResumeSectionSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Resume = z.infer<typeof ResumeSchema>;

export const AnalysisResultSchema = z.object({
  score: z.number().min(0).max(100),
  explanation: z.string().optional(),
  matchedKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  bulletSuggestions: z.array(
    z.object({
      sectionId: z.string(),
      bulletIndex: z.number(),
      original: z.string(),
      suggested: z.string(),
    }),
  ),
});

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

export const SnapshotSchema = z.object({
  id: z.string(),
  resumeId: z.string(),
  label: z.string(),
  resume: ResumeSchema,
  createdAt: z.string(),
});

export type Snapshot = z.infer<typeof SnapshotSchema>;

export function emptyProfile(): Profile {
  return ProfileSchema.parse({
    identity: { fullName: "", email: "" },
    education: [],
    skills: [],
    projects: [],
    experience: [],
    extras: [],
    onboardingStep: 0,
    onboardingComplete: false,
  });
}

export function profileMeetsMinimum(p: Profile): boolean {
  const name = p.identity.fullName.trim();
  const email = p.identity.email.trim();
  const degree = p.education.some((e) => e.degree.trim().length > 0);
  const skillCount = p.skills.reduce((n, g) => n + g.items.length, 0);
  return name.length > 0 && email.length > 0 && degree && skillCount >= 3;
}

export function countOnboardingSkills(p: Profile): number {
  return p.skills.reduce((n, g) => n + g.items.length, 0);
}

export {
  decodeHtmlEntities,
  escapeHtml,
  looksLikeRichText,
  richTextToMarkdown,
  richTextToPlain,
  sanitizeResumeSections,
  sanitizeRichText,
  toEditorHtml,
} from "./richText.js";

export {
  formatHeaderContact,
  formatItemDates,
  generatedContactLine,
} from "./resumeDisplay.js";