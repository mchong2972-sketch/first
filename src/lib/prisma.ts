import path from "path";
import { PrismaClient } from "@prisma/client";

/** SQLite 기본 경로 (프로젝트 루트 기준). `DATABASE_URL`이 있으면 그걸 우선합니다. */
function defaultSqliteUrl(): string {
  const dir = path.join(process.cwd(), "data", "voc-chat.db");
  return `file:${dir.replace(/\\/g, "/")}`;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL ?? defaultSqliteUrl(),
      },
    },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
