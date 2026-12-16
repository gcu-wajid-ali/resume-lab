import type Database from "better-sqlite3";
import { ResumeSchema, type Resume } from "@resume-lab/shared";
import { newId, nowIso } from "./util.js";

const MAX_SNAPSHOTS = 20;

export function createSnapshot(
  db: Database.Database,
  resume: Resume,
  label: string,
): string {
  const id = newId();
  db.prepare(
    "INSERT INTO snapshots (id, resume_id, label, data, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(id, resume.id, label, JSON.stringify(resume), nowIso());
  const rows = db
    .prepare(
      "SELECT id FROM snapshots WHERE resume_id = ? ORDER BY created_at DESC",
    )
    .all(resume.id) as Array<{ id: string }>;
  if (rows.length > MAX_SNAPSHOTS) {
    const toDelete = rows.slice(MAX_SNAPSHOTS);
    const del = db.prepare("DELETE FROM snapshots WHERE id = ?");
    for (const r of toDelete) del.run(r.id);
  }
  return id;
}

export function listSnapshots(
  db: Database.Database,
  resumeId: string,
): Array<{ id: string; label: string; createdAt: string }> {
  return (
    db
      .prepare(
        "SELECT id, label, created_at as createdAt FROM snapshots WHERE resume_id = ? ORDER BY created_at DESC LIMIT ?",
      )
      .all(resumeId, MAX_SNAPSHOTS) as Array<{
      id: string;
      label: string;
      createdAt: string;
    }>
  );
}

export function getSnapshotResume(
  db: Database.Database,
  snapshotId: string,
  resumeId: string,
): Resume | null {
  const row = db
    .prepare("SELECT data FROM snapshots WHERE id = ? AND resume_id = ?")
    .get(snapshotId, resumeId) as { data: string } | undefined;
  if (!row) return null;
  return ResumeSchema.parse(JSON.parse(row.data));
}