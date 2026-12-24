import { config as loadEnv } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import type { Prisma } from "./generated/prisma/client.js";
import { dbPath, toJson } from "./db.js";
import { createPrismaClient, requireDatabaseUrl } from "./prisma.js";

const repoRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);
loadEnv({ path: path.join(repoRoot, ".env") });

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@resume-lab.local";

type SqliteUser = {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
};

type SqliteProfile = {
  user_id: string;
  data: string;
};

type SqliteResume = {
  id: string;
  user_id: string;
  title: string;
  template_id: string;
  section_order: string;
  sections: string;
  created_at: string;
  updated_at: string;
};

type SqliteAnalysis = {
  id: string;
  user_id: string;
  resume_id: string | null;
  job_description: string;
  result: string;
  created_at: string;
};

type SqliteSnapshot = {
  id: string;
  resume_id: string;
  label: string;
  data: string;
  created_at: string;
};

const TABLES = [
  "users",
  "profiles",
  "resumes",
  "analyses",
  "snapshots",
] as const;

function parseSqliteJson(value: string, label: string): Prisma.InputJsonValue {
  try {
    return toJson(JSON.parse(value));
  } catch {
    throw new Error(`Invalid JSON in SQLite ${label}`);
  }
}

function jsonEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== typeof right) return false;
  if (left === null || right === null) return left === right;
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    return left.every((item, index) => jsonEqual(item, right[index]));
  }
  if (typeof left === "object" && typeof right === "object") {
    const leftKeys = Object.keys(left as object).sort();
    const rightKeys = Object.keys(right as object).sort();
    if (leftKeys.length !== rightKeys.length) return false;
    return leftKeys.every(
      (key, index) =>
        key === rightKeys[index] &&
        jsonEqual(
          (left as Record<string, unknown>)[key],
          (right as Record<string, unknown>)[key],
        ),
    );
  }
  return false;
}

function asParsedJson(value: Prisma.JsonValue): unknown {
  return typeof value === "string" ? JSON.parse(value) : value;
}

async function main(): Promise<void> {
  if (!fs.existsSync(dbPath)) {
    console.log(
      `No SQLite file at ${dbPath}. Skipping copy. Apply Prisma migrations and start the API; demo seed is enough.`,
    );
    return;
  }

  requireDatabaseUrl();
  const prisma = createPrismaClient();

  const sqlite = new Database(dbPath, {
    readonly: true,
    fileMustExist: true,
  });

  try {
    await prisma.$queryRaw`SELECT 1`;

    const users = sqlite.prepare("SELECT id, email, password_hash, created_at FROM users").all() as SqliteUser[];
    const profiles = sqlite.prepare("SELECT user_id, data FROM profiles").all() as SqliteProfile[];
    const resumes = sqlite
      .prepare(
        "SELECT id, user_id, title, template_id, section_order, sections, created_at, updated_at FROM resumes",
      )
      .all() as SqliteResume[];
    const analyses = sqlite
      .prepare(
        "SELECT id, user_id, resume_id, job_description, result, created_at FROM analyses",
      )
      .all() as SqliteAnalysis[];
    const snapshots = sqlite
      .prepare("SELECT id, resume_id, label, data, created_at FROM snapshots")
      .all() as SqliteSnapshot[];

    const sqliteCounts = {
      users: users.length,
      profiles: profiles.length,
      resumes: resumes.length,
      analyses: analyses.length,
      snapshots: snapshots.length,
    };

    await assertNoIdConflicts(prisma, users);

    if (users.length > 0) {
      await prisma.user.createMany({
        data: users.map((row) => ({
          id: row.id,
          email: row.email,
          passwordHash: row.password_hash,
          createdAt: row.created_at,
        })),
        skipDuplicates: true,
      });
    }

    if (profiles.length > 0) {
      await prisma.profile.createMany({
        data: profiles.map((row) => ({
          userId: row.user_id,
          data: parseSqliteJson(row.data, `profiles.data for ${row.user_id}`),
        })),
        skipDuplicates: true,
      });
    }

    if (resumes.length > 0) {
      await prisma.resume.createMany({
        data: resumes.map((row) => ({
          id: row.id,
          userId: row.user_id,
          title: row.title,
          templateId: row.template_id,
          sectionOrder: parseSqliteJson(
            row.section_order,
            `resumes.section_order for ${row.id}`,
          ),
          sections: parseSqliteJson(row.sections, `resumes.sections for ${row.id}`),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
        skipDuplicates: true,
      });
    }

    if (analyses.length > 0) {
      await prisma.analysis.createMany({
        data: analyses.map((row) => ({
          id: row.id,
          userId: row.user_id,
          resumeId: row.resume_id,
          jobDescription: row.job_description,
          result: parseSqliteJson(row.result, `analyses.result for ${row.id}`),
          createdAt: row.created_at,
        })),
        skipDuplicates: true,
      });
    }

    if (snapshots.length > 0) {
      await prisma.snapshot.createMany({
        data: snapshots.map((row) => ({
          id: row.id,
          resumeId: row.resume_id,
          label: row.label,
          data: parseSqliteJson(row.data, `snapshots.data for ${row.id}`),
          createdAt: row.created_at,
        })),
        skipDuplicates: true,
      });
    }

    const postgresCounts = {
      users: await prisma.user.count(),
      profiles: await prisma.profile.count(),
      resumes: await prisma.resume.count(),
      analyses: await prisma.analysis.count(),
      snapshots: await prisma.snapshot.count(),
    };

    console.log("Row counts (SQLite → Postgres):");
    let countsOk = true;
    for (const table of TABLES) {
      const from = sqliteCounts[table];
      const to = postgresCounts[table];
      const match = from === to ? "match" : "MISMATCH";
      if (from !== to) countsOk = false;
      console.log(`  ${table}: ${from} → ${to} (${match})`);
    }

    await spotCheck(prisma, {
      users,
      profiles,
      resumes,
      analyses,
      snapshots,
    });

    if (!countsOk) {
      throw new Error(
        "Row counts differ. Postgres may already have extra rows, or the copy did not finish. SQLite was left unchanged.",
      );
    }

    console.log(
      `Copy finished. SQLite backup left at ${dbPath}. Start the API after this; seed skips the demo user if that email already exists.`,
    );
  } finally {
    sqlite.close();
    await prisma.$disconnect().catch(() => undefined);
  }
}

async function assertNoIdConflicts(
  prisma: ReturnType<typeof createPrismaClient>,
  users: SqliteUser[],
): Promise<void> {
  for (const row of users) {
    const byEmail = await prisma.user.findUnique({
      where: { email: row.email },
      select: { id: true },
    });
    if (byEmail && byEmail.id !== row.id) {
      throw new Error(
        `Postgres already has ${row.email} with id ${byEmail.id}, but SQLite has id ${row.id}. Stop the API, empty the Postgres tables (or use a fresh database), then copy before starting the API so seed does not create a new demo user.`,
      );
    }
  }
}

async function spotCheck(
  prisma: ReturnType<typeof createPrismaClient>,
  data: {
    users: SqliteUser[];
    profiles: SqliteProfile[];
    resumes: SqliteResume[];
    analyses: SqliteAnalysis[];
    snapshots: SqliteSnapshot[];
  },
): Promise<void> {
  const demo =
    data.users.find((row) => row.email === DEMO_EMAIL) ?? data.users[0];
  if (!demo) {
    console.log("Spot-check: SQLite has no users.");
    return;
  }

  const copiedUser = await prisma.user.findUnique({ where: { id: demo.id } });
  if (
    !copiedUser ||
    copiedUser.email !== demo.email ||
    copiedUser.passwordHash !== demo.password_hash ||
    copiedUser.createdAt !== demo.created_at
  ) {
    throw new Error(`Spot-check failed for user ${demo.email}`);
  }
  console.log(`Spot-check: user ${demo.email} kept id, email, password hash, and created_at.`);

  const profile = data.profiles.find((row) => row.user_id === demo.id) ?? data.profiles[0];
  if (profile) {
    const copied = await prisma.profile.findUnique({
      where: { userId: profile.user_id },
    });
    if (
      !copied ||
      !jsonEqual(asParsedJson(copied.data), JSON.parse(profile.data))
    ) {
      throw new Error(`Spot-check failed for profile ${profile.user_id}`);
    }
    console.log(`Spot-check: profile ${profile.user_id} JSON matches.`);
  } else {
    console.log("Spot-check: SQLite has no profiles.");
  }

  const resume = data.resumes[0];
  if (resume) {
    const copied = await prisma.resume.findUnique({ where: { id: resume.id } });
    if (
      !copied ||
      copied.userId !== resume.user_id ||
      copied.title !== resume.title ||
      copied.templateId !== resume.template_id ||
      copied.createdAt !== resume.created_at ||
      copied.updatedAt !== resume.updated_at ||
      !jsonEqual(asParsedJson(copied.sectionOrder), JSON.parse(resume.section_order)) ||
      !jsonEqual(asParsedJson(copied.sections), JSON.parse(resume.sections))
    ) {
      throw new Error(`Spot-check failed for resume ${resume.id}`);
    }
    console.log(`Spot-check: resume ${resume.id} kept title, template, JSON, and timestamps.`);
  } else {
    console.log("Spot-check: SQLite has no resumes.");
  }

  const analysis = data.analyses[0];
  if (analysis) {
    const copied = await prisma.analysis.findUnique({
      where: { id: analysis.id },
    });
    if (
      !copied ||
      copied.userId !== analysis.user_id ||
      copied.resumeId !== analysis.resume_id ||
      copied.jobDescription !== analysis.job_description ||
      copied.createdAt !== analysis.created_at ||
      !jsonEqual(asParsedJson(copied.result), JSON.parse(analysis.result))
    ) {
      throw new Error(`Spot-check failed for analysis ${analysis.id}`);
    }
    console.log(`Spot-check: analysis ${analysis.id} kept resume_id, JSON, and created_at.`);
  } else {
    console.log("Spot-check: SQLite has no analyses.");
  }

  const snapshot = data.snapshots[0];
  if (snapshot) {
    const copied = await prisma.snapshot.findUnique({
      where: { id: snapshot.id },
    });
    if (
      !copied ||
      copied.resumeId !== snapshot.resume_id ||
      copied.label !== snapshot.label ||
      copied.createdAt !== snapshot.created_at ||
      !jsonEqual(asParsedJson(copied.data), JSON.parse(snapshot.data))
    ) {
      throw new Error(`Spot-check failed for snapshot ${snapshot.id}`);
    }
    console.log(`Spot-check: snapshot ${snapshot.id} kept label, JSON, and created_at.`);
  } else {
    console.log("Spot-check: SQLite has no snapshots.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
