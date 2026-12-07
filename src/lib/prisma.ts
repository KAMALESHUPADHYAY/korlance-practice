import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function resolvePostgresUrl(): string | undefined {
  const candidates = [
    process.env.POSTGRES_URL,
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL,
  ];
  return (
    candidates.find(
      (u) => typeof u === "string" && (u.startsWith("postgres://") || u.startsWith("postgresql://"))
    ) ?? process.env.DATABASE_URL
  );
}

const resolvedUrl = resolvePostgresUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
