import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg(databaseUrl) });

  // Bootstrap stage: no domain data exists yet. This script keeps the seeding
  // pipeline (`pnpm db:seed`) wired so domain modules can add real seed logic here later.
  console.log('No seed data defined yet.');

  await prisma.$disconnect();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
