import { randomBytes } from "node:crypto";

export function newId(): string {
  return randomBytes(12).toString("hex");
}

export function nowIso(): string {
  return new Date().toISOString();
}