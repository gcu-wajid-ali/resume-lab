import type { PrismaClient } from "./generated/prisma/client.js";
import { ResumeSchema, type Resume } from "@resume-lab/shared";
import { asJson, toJson } from "./db.js";
import { newId, nowIso } from "./util.js";

const MAX_SNAPSHOTS = 20;

export async function createSnapshot(
  prisma: PrismaClient,
  resume: Resume,
  label: string,
): Promise<string> {
  const id = newId();
  await prisma.snapshot.create({
    data: {
      id,
      resumeId: resume.id,
      label,
      data: toJson(resume),
      createdAt: nowIso(),
    },
  });
  const rows = await prisma.snapshot.findMany({
    where: { resumeId: resume.id },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (rows.length > MAX_SNAPSHOTS) {
    const toDelete = rows.slice(MAX_SNAPSHOTS).map((row) => row.id);
    await prisma.snapshot.deleteMany({ where: { id: { in: toDelete } } });
  }
  return id;
}

export async function listSnapshots(
  prisma: PrismaClient,
  resumeId: string,
): Promise<Array<{ id: string; label: string; createdAt: string }>> {
  return prisma.snapshot.findMany({
    where: { resumeId },
    orderBy: { createdAt: "desc" },
    take: MAX_SNAPSHOTS,
    select: { id: true, label: true, createdAt: true },
  });
}

export async function getSnapshotResume(
  prisma: PrismaClient,
  snapshotId: string,
  resumeId: string,
): Promise<Resume | null> {
  const row = await prisma.snapshot.findFirst({
    where: { id: snapshotId, resumeId },
    select: { data: true },
  });
  if (!row) return null;
  return ResumeSchema.parse(asJson(row.data));
}
