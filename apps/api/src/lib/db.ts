import { PrismaClient, Prisma } from "@prisma/client";
export const prisma = new PrismaClient({ log: [] });
export type DB = PrismaClient | Prisma.TransactionClient;
export async function accessLock(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(91734521)`;
}
