import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Prisma } from "./generated/prisma/client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Kept so the later SQLite copy can still find the old file. */
export const dataDir = path.join(__dirname, "..", "data");
export const dbPath = path.join(dataDir, "resume-lab.db");

export {
  connectPostgres,
  getPrisma,
  requireDatabaseUrl,
} from "./prisma.js";

export function asJson(value: Prisma.JsonValue): unknown {
  return typeof value === "string" ? JSON.parse(value) : value;
}

export function toJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}
