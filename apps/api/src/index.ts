import { config as loadEnv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

loadEnv({
  path: path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
    "..",
    ".env",
  ),
});
import express from "express";
import cors from "cors";
import cookieSession from "cookie-session";
import {
  ProfileSchema,
  ResumeSchema,
  ResumeSectionSchema,
  TemplateIdSchema,
  AnalysisResultSchema,
  sanitizeResumeSections,
  sanitizeRichText,
  type Profile,
  type Resume,
} from "@resume-lab/shared";
import { z } from "zod";
import { asJson, connectPostgres, getPrisma, toJson } from "./db.js";
import { getProfile, saveProfile } from "./profileStore.js";
import { seedDemoUser } from "./seed.js";
import { requireAuth, registerUser, loginUser } from "./auth.js";
import {
  createResumeFromProfile,
  resumeToMarkdown,
  switchTemplateKeepContent,
} from "./resumeBuilder.js";
import { syncResumeFromProfile } from "./profileResumeSync.js";
import { analyseResumeAgainstJdWithLlm } from "./analyze.js";
import { AI_SYSTEM, groqComplete } from "./ai.js";
import { createSnapshot, getSnapshotResume, listSnapshots } from "./snapshots.js";
import { newId, nowIso } from "./util.js";

const PORT = Number(process.env.PORT ?? 8787);
const SESSION_SECRET = process.env.SESSION_SECRET ?? "dev-secret-change-me";
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@resume-lab.local";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "demo1234";
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";

try {
  await connectPostgres();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const prisma = getPrisma();
await seedDemoUser(prisma, DEMO_EMAIL, DEMO_PASSWORD);

function param(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

const app = express();
app.set("trust proxy", 1);
app.use(
  cors({
    origin: ["http://localhost:5177", "http://127.0.0.1:5177"],
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(
  cookieSession({
    name: "srl_session",
    keys: [SESSION_SECRET],
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  }),
);

async function loadProfile(userId: string): Promise<Profile> {
  return getProfile(prisma, userId);
}

async function persistProfile(userId: string, profile: Profile) {
  await saveProfile(prisma, userId, profile);
}

async function getResume(userId: string, resumeId: string): Promise<Resume | null> {
  const row = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
  });
  if (!row) return null;
  return ResumeSchema.parse({
    id: row.id,
    userId: row.userId,
    title: row.title,
    templateId: row.templateId,
    sectionOrder: asJson(row.sectionOrder),
    sections: asJson(row.sections),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

async function persistResume(resume: Resume) {
  await prisma.resume.upsert({
    where: { id: resume.id },
    create: {
      id: resume.id,
      userId: resume.userId,
      title: resume.title,
      templateId: resume.templateId,
      sectionOrder: toJson(resume.sectionOrder),
      sections: toJson(resume.sections),
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt,
    },
    update: {
      title: resume.title,
      templateId: resume.templateId,
      sectionOrder: toJson(resume.sectionOrder),
      sections: toJson(resume.sections),
      updatedAt: resume.updatedAt,
    },
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "student-resume-lab" });
});

app.post("/api/auth/register", async (req, res) => {
  const body = z
    .object({ email: z.string().email(), password: z.string().min(6) })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid registration details" });
    return;
  }
  const result = await registerUser(prisma, body.data.email, body.data.password);
  if ("error" in result) {
    res.status(409).json({ error: result.error });
    return;
  }
  req.session = { userId: result.id };
  res.json({ ok: true });
});

app.post("/api/auth/login", async (req, res) => {
  const body = z
    .object({ email: z.string().email(), password: z.string() })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid credentials" });
    return;
  }
  const result = await loginUser(prisma, body.data.email, body.data.password);
  if (!result) {
    res.status(401).json({ error: "Incorrect email or password" });
    return;
  }
  req.session = { userId: result.id };
  res.json({ ok: true });
});

app.post("/api/auth/logout", (req, res) => {
  req.session = null;
  res.json({ ok: true });
});

app.get("/api/auth/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { id: true, email: true, createdAt: true },
  });
  res.json({
    user: user
      ? { id: user.id, email: user.email, created_at: user.createdAt }
      : user,
    profile: await loadProfile(req.userId!),
  });
});

app.get("/api/profile", requireAuth, async (req, res) => {
  res.json(await loadProfile(req.userId!));
});

app.patch("/api/profile", requireAuth, async (req, res) => {
  const current = await loadProfile(req.userId!);
  const merged = ProfileSchema.parse({
    ...current,
    ...req.body,
    identity: {
      ...current.identity,
      ...(req.body?.identity ?? {}),
    },
  });
  await persistProfile(req.userId!, merged);
  await syncExistingResumesFromProfile(req.userId!, current, merged);
  res.json(merged);
});

async function syncExistingResumesFromProfile(
  userId: string,
  oldProfile: Profile,
  newProfile: Profile,
) {
  const rows = await prisma.resume.findMany({
    where: { userId },
  });
  for (const row of rows) {
    const resume = ResumeSchema.parse({
      id: row.id,
      userId: row.userId,
      title: row.title,
      templateId: row.templateId,
      sectionOrder: asJson(row.sectionOrder),
      sections: asJson(row.sections),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
    const synced = syncResumeFromProfile(resume, oldProfile, newProfile);
    if (JSON.stringify(synced.sections) === JSON.stringify(resume.sections)) {
      continue;
    }
    await persistResume({ ...synced, updatedAt: nowIso() });
  }
}

app.get("/api/resumes", requireAuth, async (req, res) => {
  const rows = await prisma.resume.findMany({
    where: { userId: req.userId! },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, templateId: true, updatedAt: true },
  });
  res.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      templateId: r.templateId,
      updatedAt: r.updatedAt,
    })),
  );
});

app.post("/api/resumes", requireAuth, async (req, res) => {
  const body = z
    .object({
      title: z.string().min(1).default("My CV"),
      templateId: TemplateIdSchema,
    })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid resume payload" });
    return;
  }
  const profile = await loadProfile(req.userId!);
  const resume = createResumeFromProfile(
    req.userId!,
    body.data.title,
    body.data.templateId,
    profile,
  );
  await persistResume(resume);
  res.status(201).json(resume);
});

app.get("/api/resumes/:id", requireAuth, async (req, res) => {
  const resume = await getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  res.json(resume);
});

app.patch("/api/resumes/:id", requireAuth, async (req, res) => {
  const resume = await getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const patch = z
    .object({
      title: z.string().min(1).optional(),
      templateId: TemplateIdSchema.optional(),
      sectionOrder: z.array(z.string()).optional(),
      sections: z.array(ResumeSectionSchema).optional(),
    })
    .safeParse(req.body);
  if (!patch.success) {
    res.status(400).json({ error: "Invalid patch" });
    return;
  }
  let updated: Resume = {
    ...resume,
    ...patch.data,
    sections: patch.data.sections
      ? sanitizeResumeSections(patch.data.sections)
      : resume.sections,
    updatedAt: nowIso(),
  } as Resume;
  if (patch.data.templateId && patch.data.templateId !== resume.templateId) {
    updated = switchTemplateKeepContent(updated, patch.data.templateId);
  }
  await persistResume(updated);
  res.json(updated);
});

app.delete("/api/resumes/:id", requireAuth, async (req, res) => {
  const info = await prisma.resume.deleteMany({
    where: { id: param(req.params.id), userId: req.userId! },
  });
  if (info.count === 0) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  res.json({ ok: true });
});

app.post("/api/resumes/:id/duplicate", requireAuth, async (req, res) => {
  const resume = await getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const copy: Resume = {
    ...resume,
    id: newId(),
    title: `${resume.title} (copy)`,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  await persistResume(copy);
  res.status(201).json(copy);
});

app.get("/api/resumes/:id/markdown", requireAuth, async (req, res) => {
  const resume = await getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const md = resumeToMarkdown(resume);
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${resume.title.replace(/[^a-z0-9-_]/gi, "_")}.md"`,
  );
  res.send(md);
});

app.get("/api/resumes/:id/snapshots", requireAuth, async (req, res) => {
  const resume = await getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  res.json(await listSnapshots(prisma, resume.id));
});

app.post("/api/resumes/:id/snapshots", requireAuth, async (req, res) => {
  const resume = await getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const label =
    z.object({ label: z.string().optional() }).safeParse(req.body).data?.label ??
    "Manual snapshot";
  const id = await createSnapshot(prisma, resume, label);
  res.status(201).json({ id });
});

app.post("/api/resumes/:id/snapshots/:snapshotId/restore", requireAuth, async (req, res) => {
  const resumeId = param(req.params.id);
  const current = await getResume(req.userId!, resumeId);
  if (!current) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  await createSnapshot(prisma, current, "Before restore");
  const restored = await getSnapshotResume(
    prisma,
    param(req.params.snapshotId),
    resumeId,
  );
  if (!restored) {
    res.status(404).json({ error: "Snapshot not found" });
    return;
  }
  const merged: Resume = { ...restored, updatedAt: nowIso() };
  await persistResume(merged);
  res.json(merged);
});

app.post("/api/analyze", requireAuth, async (req, res) => {
  const body = z
    .object({
      resumeId: z.string(),
      jobDescription: z.string().min(20),
    })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid analyse request" });
    return;
  }
  const resume = await getResume(req.userId!, body.data.resumeId);
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const result = await analyseResumeAgainstJdWithLlm(
    resume,
    body.data.jobDescription,
    GROQ_API_KEY,
    GROQ_MODEL,
  );
  AnalysisResultSchema.parse(result);
  const id = newId();
  await prisma.analysis.create({
    data: {
      id,
      userId: req.userId!,
      resumeId: resume.id,
      jobDescription: body.data.jobDescription,
      result: toJson(result),
      createdAt: nowIso(),
    },
  });
  res.json({ id, result });
});

app.get("/api/analyses", requireAuth, async (req, res) => {
  const rows = await prisma.analysis.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      resumeId: true,
      jobDescription: true,
      result: true,
      createdAt: true,
    },
  });
  res.json(
    rows.map((r) => ({
      id: r.id,
      resumeId: r.resumeId,
      jobDescription: r.jobDescription.slice(0, 200),
      result: asJson(r.result),
      createdAt: r.createdAt,
    })),
  );
});

app.post("/api/analyze/:analysisId/apply-suggestion", requireAuth, async (req, res) => {
  const body = z
    .object({
      sectionId: z.string(),
      bulletIndex: z.number(),
      suggested: z.string(),
    })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid apply payload" });
    return;
  }
  const row = await prisma.analysis.findFirst({
    where: { id: param(req.params.analysisId), userId: req.userId! },
    select: { resumeId: true },
  });
  if (!row) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }
  const resume = row.resumeId
    ? await getResume(req.userId!, row.resumeId)
    : null;
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  await createSnapshot(prisma, resume, "Before analysis suggestion");
  const sections = resume.sections.map((section) => {
    if (section.id !== body.data.sectionId) return section;
    const c = { ...section.content } as { items?: Array<Record<string, unknown>> };
    if (!c.items) return section;
    const itemIndex = Math.floor(body.data.bulletIndex / 100);
    const bulletIdx = body.data.bulletIndex % 100;
    const items = c.items.map((item, idx) => {
      if (idx !== itemIndex) return item;
      const bullets = [...((item.bullets as string[]) ?? [])];
      if (bullets[bulletIdx] !== undefined) {
        bullets[bulletIdx] = body.data.suggested;
        return { ...item, bullets };
      }
      const highlights = [...((item.highlights as string[]) ?? [])];
      if (highlights[bulletIdx] !== undefined) {
        highlights[bulletIdx] = body.data.suggested;
        return { ...item, highlights };
      }
      return item;
    });
    return { ...section, content: { ...c, items } };
  });
  const updated: Resume = { ...resume, sections, updatedAt: nowIso() };
  await persistResume(updated);
  res.json(updated);
});

async function aiRoute(
  system: string,
  userPrompt: string,
  res: express.Response,
) {
  try {
    const text = await groqComplete(GROQ_API_KEY, GROQ_MODEL, system, userPrompt);
    res.json({ suggestion: text });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
}

app.post("/api/ai/rewrite-bullet", requireAuth, async (req, res) => {
  const body = z.object({ bullet: z.string().min(1) }).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Bullet required" });
    return;
  }
  await aiRoute(
    AI_SYSTEM.bullet,
    `Bullet: ${body.data.bullet}`,
    res,
  );
});

app.post("/api/ai/expand-project", requireAuth, async (req, res) => {
  const body = z.object({ text: z.string().min(1) }).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Text required" });
    return;
  }
  await aiRoute(AI_SYSTEM.project, body.data.text, res);
});

app.post("/api/ai/draft-summary", requireAuth, async (req, res) => {
  const profile = await loadProfile(req.userId!);
  const { identity } = profile;
  // Headline and location belong in a CV profile summary. Phone, LinkedIn,
  // and portfolio stay on the header, so they are omitted from this prompt.
  const summaryProfile = {
    fullName: identity.fullName,
    email: identity.email,
    headline: identity.headline ?? "",
    location: identity.location ?? "",
    summary: identity.summary ?? "",
  };
  await aiRoute(
    AI_SYSTEM.summary,
    `Profile JSON: ${JSON.stringify(summaryProfile)}`,
    res,
  );
});

app.post("/api/ai/cover-letter", requireAuth, async (req, res) => {
  const body = z
    .object({ jobDescription: z.string().optional(), role: z.string().optional() })
    .safeParse(req.body);
  await aiRoute(
    AI_SYSTEM.cover,
    `Role: ${body.data?.role ?? "Graduate role"}\nJD: ${body.data?.jobDescription ?? ""}`,
    res,
  );
});

app.post("/api/ai/apply", requireAuth, async (req, res) => {
  const body = z
    .object({
      resumeId: z.string(),
      sectionId: z.string(),
      field: z.string(),
      value: z.string(),
    })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid apply payload" });
    return;
  }
  const resume = await getResume(req.userId!, body.data.resumeId);
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  await createSnapshot(prisma, resume, "Before AI apply");
  const sections = resume.sections.map((s) => {
    if (s.id !== body.data.sectionId) return s;
    if (body.data.field === "summaryText") {
      return { ...s, content: { ...s.content, text: sanitizeRichText(body.data.value) } };
    }
    if (body.data.field === "customBody") {
      return { ...s, content: { ...s.content, body: sanitizeRichText(body.data.value) } };
    }
    // field format: bullet:<itemIndex>:<bulletIndex>
    if (body.data.field.startsWith("bullet:")) {
      const parts = body.data.field.split(":");
      const itemIdx = Number(parts[1]);
      const bulletIdx = Number(parts[2]);
      const c = s.content as { items?: Array<{ bullets?: string[]; highlights?: string[] }> };
      const items = (c.items ?? []).map((item, i) => {
        if (i !== itemIdx) return item;
        const bullets = [...(item.bullets ?? item.highlights ?? [])];
        bullets[bulletIdx] = sanitizeRichText(body.data.value);
        return { ...item, bullets };
      });
      return { ...s, content: { ...c, items } };
    }
    return { ...s, content: { ...s.content, [body.data.field]: body.data.value } };
  });
  const updated: Resume = { ...resume, sections, updatedAt: nowIso() };
  await persistResume(updated);
  res.json(updated);
});

app.listen(PORT, () => {
  console.log(`Student Resume Lab API listening on http://localhost:${PORT}`);
});