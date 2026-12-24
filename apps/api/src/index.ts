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
  type Profile,
  type Resume,
} from "@resume-lab/shared";
import { z } from "zod";
import { openDb } from "./db.js";
import { connectPostgres } from "./prisma.js";
import { seedDemoUser } from "./seed.js";
import { requireAuth, registerUser, loginUser } from "./auth.js";
import {
  createResumeFromProfile,
  resumeToMarkdown,
  switchTemplateKeepContent,
} from "./resumeBuilder.js";
import { analyseResumeAgainstJd } from "./analyze.js";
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

const db = openDb();
seedDemoUser(db, DEMO_EMAIL, DEMO_PASSWORD);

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

function getProfile(userId: string): Profile {
  const row = db
    .prepare("SELECT data FROM profiles WHERE user_id = ?")
    .get(userId) as { data: string } | undefined;
  if (!row) return ProfileSchema.parse({});
  return ProfileSchema.parse(JSON.parse(row.data));
}

function saveProfile(userId: string, profile: Profile) {
  db.prepare(
    "INSERT INTO profiles (user_id, data) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data",
  ).run(userId, JSON.stringify(profile));
}

function getResume(userId: string, resumeId: string): Resume | null {
  const row = db
    .prepare("SELECT * FROM resumes WHERE id = ? AND user_id = ?")
    .get(resumeId, userId) as Record<string, string> | undefined;
  if (!row) return null;
  return ResumeSchema.parse({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    templateId: row.template_id,
    sectionOrder: JSON.parse(row.section_order),
    sections: JSON.parse(row.sections),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function persistResume(resume: Resume) {
  db.prepare(
    `INSERT INTO resumes (id, user_id, title, template_id, section_order, sections, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       template_id = excluded.template_id,
       section_order = excluded.section_order,
       sections = excluded.sections,
       updated_at = excluded.updated_at`,
  ).run(
    resume.id,
    resume.userId,
    resume.title,
    resume.templateId,
    JSON.stringify(resume.sectionOrder),
    JSON.stringify(resume.sections),
    resume.createdAt,
    resume.updatedAt,
  );
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "student-resume-lab" });
});

app.post("/api/auth/register", (req, res) => {
  const body = z
    .object({ email: z.string().email(), password: z.string().min(6) })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid registration details" });
    return;
  }
  const result = registerUser(db, body.data.email, body.data.password);
  if ("error" in result) {
    res.status(409).json({ error: result.error });
    return;
  }
  req.session = { userId: result.id };
  res.json({ ok: true });
});

app.post("/api/auth/login", (req, res) => {
  const body = z
    .object({ email: z.string().email(), password: z.string() })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid credentials" });
    return;
  }
  const result = loginUser(db, body.data.email, body.data.password);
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

app.get("/api/auth/me", requireAuth, (req, res) => {
  const user = db
    .prepare("SELECT id, email, created_at FROM users WHERE id = ?")
    .get(req.userId!) as { id: string; email: string; created_at: string };
  res.json({ user, profile: getProfile(req.userId!) });
});

app.get("/api/profile", requireAuth, (req, res) => {
  res.json(getProfile(req.userId!));
});

app.patch("/api/profile", requireAuth, (req, res) => {
  const current = getProfile(req.userId!);
  const merged = ProfileSchema.parse({ ...current, ...req.body });
  saveProfile(req.userId!, merged);
  res.json(merged);
});

app.get("/api/resumes", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      "SELECT id, title, template_id, updated_at FROM resumes WHERE user_id = ? ORDER BY updated_at DESC",
    )
    .all(req.userId!) as Array<{
    id: string;
    title: string;
    template_id: string;
    updated_at: string;
  }>;
  res.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      templateId: r.template_id,
      updatedAt: r.updated_at,
    })),
  );
});

app.post("/api/resumes", requireAuth, (req, res) => {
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
  const profile = getProfile(req.userId!);
  const resume = createResumeFromProfile(
    req.userId!,
    body.data.title,
    body.data.templateId,
    profile,
  );
  persistResume(resume);
  res.status(201).json(resume);
});

app.get("/api/resumes/:id", requireAuth, (req, res) => {
  const resume = getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  res.json(resume);
});

app.patch("/api/resumes/:id", requireAuth, (req, res) => {
  const resume = getResume(req.userId!, param(req.params.id));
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
    updatedAt: nowIso(),
  } as Resume;
  if (patch.data.templateId && patch.data.templateId !== resume.templateId) {
    updated = switchTemplateKeepContent(updated, patch.data.templateId);
  }
  persistResume(updated);
  res.json(updated);
});

app.delete("/api/resumes/:id", requireAuth, (req, res) => {
  const info = db
    .prepare("DELETE FROM resumes WHERE id = ? AND user_id = ?")
    .run(param(req.params.id), req.userId!);
  if (info.changes === 0) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  res.json({ ok: true });
});

app.post("/api/resumes/:id/duplicate", requireAuth, (req, res) => {
  const resume = getResume(req.userId!, param(req.params.id));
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
  persistResume(copy);
  res.status(201).json(copy);
});

app.get("/api/resumes/:id/markdown", requireAuth, (req, res) => {
  const resume = getResume(req.userId!, param(req.params.id));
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

app.get("/api/resumes/:id/snapshots", requireAuth, (req, res) => {
  const resume = getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  res.json(listSnapshots(db, resume.id));
});

app.post("/api/resumes/:id/snapshots", requireAuth, (req, res) => {
  const resume = getResume(req.userId!, param(req.params.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const label =
    z.object({ label: z.string().optional() }).safeParse(req.body).data?.label ??
    "Manual snapshot";
  const id = createSnapshot(db, resume, label);
  res.status(201).json({ id });
});

app.post("/api/resumes/:id/snapshots/:snapshotId/restore", requireAuth, (req, res) => {
  const resumeId = param(req.params.id);
  const current = getResume(req.userId!, resumeId);
  if (!current) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  createSnapshot(db, current, "Before restore");
  const restored = getSnapshotResume(
    db,
    param(req.params.snapshotId),
    resumeId,
  );
  if (!restored) {
    res.status(404).json({ error: "Snapshot not found" });
    return;
  }
  const merged: Resume = { ...restored, updatedAt: nowIso() };
  persistResume(merged);
  res.json(merged);
});

app.post("/api/analyze", requireAuth, (req, res) => {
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
  const resume = getResume(req.userId!, body.data.resumeId);
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  const result = analyseResumeAgainstJd(resume, body.data.jobDescription);
  AnalysisResultSchema.parse(result);
  const id = newId();
  db.prepare(
    "INSERT INTO analyses (id, user_id, resume_id, job_description, result, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    req.userId!,
    resume.id,
    body.data.jobDescription,
    JSON.stringify(result),
    nowIso(),
  );
  res.json({ id, result });
});

app.get("/api/analyses", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      "SELECT id, resume_id, job_description, result, created_at FROM analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    )
    .all(req.userId!) as Array<{
    id: string;
    resume_id: string;
    job_description: string;
    result: string;
    created_at: string;
  }>;
  res.json(
    rows.map((r) => ({
      id: r.id,
      resumeId: r.resume_id,
      jobDescription: r.job_description.slice(0, 200),
      result: JSON.parse(r.result),
      createdAt: r.created_at,
    })),
  );
});

app.post("/api/analyze/:analysisId/apply-suggestion", requireAuth, (req, res) => {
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
  const row = db
    .prepare("SELECT resume_id FROM analyses WHERE id = ? AND user_id = ?")
    .get(param(req.params.analysisId), req.userId!) as { resume_id: string } | undefined;
  if (!row) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }
  const resume = getResume(req.userId!, row.resume_id);
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  createSnapshot(db, resume, "Before analysis suggestion");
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
  persistResume(updated);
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
  const profile = getProfile(req.userId!);
  await aiRoute(
    AI_SYSTEM.summary,
    `Profile JSON: ${JSON.stringify(profile.identity)}`,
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

app.post("/api/ai/apply", requireAuth, (req, res) => {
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
  const resume = getResume(req.userId!, body.data.resumeId);
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }
  createSnapshot(db, resume, "Before AI apply");
  const sections = resume.sections.map((s) => {
    if (s.id !== body.data.sectionId) return s;
    if (body.data.field === "summaryText") {
      return { ...s, content: { ...s.content, text: body.data.value } };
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
        bullets[bulletIdx] = body.data.value;
        return { ...item, bullets };
      });
      return { ...s, content: { ...c, items } };
    }
    return { ...s, content: { ...s.content, [body.data.field]: body.data.value } };
  });
  const updated: Resume = { ...resume, sections, updatedAt: nowIso() };
  persistResume(updated);
  res.json(updated);
});

app.listen(PORT, () => {
  console.log(`Student Resume Lab API listening on http://localhost:${PORT}`);
});