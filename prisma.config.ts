import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const directUrl = process.env.DIRECT_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  engine: "classic",
  datasource: {
    // Runtime / pooled URL. Migrations use DIRECT_URL when set (Neon non-pooler).
    url: env("DATABASE_URL"),
    ...(directUrl ? { directUrl } : {}),
  },
});
