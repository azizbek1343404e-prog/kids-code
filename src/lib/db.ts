import 'server-only';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '@/config/env';
import { PrismaClient } from '@/generated/prisma/client';

function connect(): PrismaClient {
  const url = env().DATABASE_URL;
  const adapter = /^postgres(ql)?:/.test(url)
    ? new PrismaPg({ connectionString: url })
    : new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

// Next.js reloads modules in development; one connection must survive that.
const store = globalThis as typeof globalThis & { __kcDb?: PrismaClient };

export const db: PrismaClient = (store.__kcDb ??= connect());
