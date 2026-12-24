import { config as loadEnv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

const apiDir = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(apiDir, "..", "..", ".env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Empty during generate/CI when DATABASE_URL is unset. Runtime still requires it.
    url: process.env.DATABASE_URL ?? "",
  },
});
