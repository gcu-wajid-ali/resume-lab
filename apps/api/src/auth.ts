import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import type Database from "better-sqlite3";
import { emptyProfile } from "@resume-lab/shared";
import { newId, nowIso } from "./util.js";

declare module "express-serve-static-core" {
  interface Request {
    userId?: string;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const uid = req.session?.userId;
  if (!uid) {
    res.status(401).json({ error: "Unauthorised" });
    return;
  }
  req.userId = uid;
  next();
}

export function registerUser(
  db: Database.Database,
  email: string,
  password: string,
): { id: string } | { error: string } {
  const normalised = email.trim().toLowerCase();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(normalised);
  if (existing) return { error: "Email already registered" };
  const id = newId();
  const hash = bcrypt.hashSync(password, 10);
  db.prepare(
    "INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
  ).run(id, normalised, hash, nowIso());
  db.prepare("INSERT INTO profiles (user_id, data) VALUES (?, ?)").run(
    id,
    JSON.stringify(emptyProfile()),
  );
  return { id };
}

export function loginUser(
  db: Database.Database,
  email: string,
  password: string,
): { id: string } | null {
  const normalised = email.trim().toLowerCase();
  const row = db
    .prepare("SELECT id, password_hash FROM users WHERE email = ?")
    .get(normalised) as { id: string; password_hash: string } | undefined;
  if (!row) return null;
  if (!bcrypt.compareSync(password, row.password_hash)) return null;
  return { id: row.id };
}