import { PrismaClient } from '../../prisma/generated/index.js';
import { PrismaBetterSQLite3 } from '@prisma/adapter-better-sqlite3';

export class PrismaService extends PrismaClient {
  constructor() {
    const databaseUrl = process.env.DATABASE_URL ?? 'file:./../prisma/dev.db';
    if (typeof databaseUrl !== 'string' || databaseUrl.trim() === '') {
      throw new Error('DATABASE_URL must be a non-empty SQLite URL (e.g. file:./prisma/dev.db)');
    }
    const adapter = new PrismaBetterSQLite3({ url: databaseUrl });
    super({ adapter });
  }
}

export const prismaService: PrismaService = new PrismaService();
