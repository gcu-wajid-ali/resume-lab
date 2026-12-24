import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

let prisma: PrismaClient | undefined;

export function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is missing. Set it in the repo-root .env, for example postgresql://resume_lab:PASSWORD@127.0.0.1:5433/resume_lab",
    );
  }
  return url;
}

export function createPrismaClient(databaseUrl = requireDatabaseUrl()): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}

export function getPrisma(): PrismaClient {
  if (!prisma) {
    throw new Error("Prisma Client is not connected. Call connectPostgres() first.");
  }
  return prisma;
}

export async function connectPostgres(): Promise<PrismaClient> {
  const client = createPrismaClient();
  try {
    await client.$queryRaw`SELECT 1`;
  } catch (error) {
    await client.$disconnect().catch(() => undefined);
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not connect to Postgres using DATABASE_URL. ${detail}`,
    );
  }
  prisma = client;
  return client;
}
