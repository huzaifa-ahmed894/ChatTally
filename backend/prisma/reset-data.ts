import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction([
    prisma.reviewQueue.deleteMany(),
    prisma.confirmation.deleteMany(),
    prisma.promise.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.udhaarRecord.deleteMany(),
    prisma.customTab.deleteMany(),
    prisma.message.deleteMany(),
    prisma.contact.deleteMany(),
    prisma.user.deleteMany(),
  ]);
  console.log('Cleared all ChatTally test data.');
}

main()
  .catch((err) => {
    console.error('Failed to reset data:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
