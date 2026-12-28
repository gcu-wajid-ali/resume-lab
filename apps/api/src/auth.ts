import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import type { PrismaClient } from "./generated/prisma/client.js";
import { emptyProfile } from "@resume-lab/shared";
import { toJson } from "./db.js";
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

export async function registerUser(
  prisma: PrismaClient,
  email: string,
  password: string,
): Promise<{ id: string } | { error: string }> {
  const normalised = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email: normalised },
    select: { id: true },
  });
  if (existing) return { error: "Email already registered" };
  const id = newId();
  const hash = await bcrypt.hash(password, 10);
  await prisma.$transaction([
    prisma.user.create({
      data: {
        id,
        email: normalised,
        passwordHash: hash,
        createdAt: nowIso(),
      },
    }),
    prisma.profile.create({
      data: {
        userId: id,
        data: toJson(emptyProfile()),
      },
    }),
  ]);
  return { id };
}

export async function loginUser(
  prisma: PrismaClient,
  email: string,
  password: string,
): Promise<{ id: string } | null> {
  const normalised = email.trim().toLowerCase();
  const row = await prisma.user.findUnique({
    where: { email: normalised },
    select: { id: true, passwordHash: true },
  });
  if (!row) return null;
  if (!(await bcrypt.compare(password, row.passwordHash))) return null;
  return { id: row.id };
}
