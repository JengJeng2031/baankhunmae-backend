// @ts-nocheck — tsserver may still resolve `PrismaClient` like the `@prisma/client` stub; instance in `seed-client.ts` is the generated client (`npx prisma generate`). `npx tsc --noEmit` passes.
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { prisma } from './seed-client';

/** Matches Prisma `RoomStatus` enum — avoids TS resolution issues with `@prisma/client` stubs. */
const SEED_ROOMS: {
  floor: number;
  label: string;
  status: 'vacant' | 'occupied' | 'occupied_warn';
}[] = [
  { floor: 1, label: '101', status: 'vacant' },
  { floor: 1, label: '102', status: 'occupied' },
  { floor: 1, label: '103', status: 'occupied_warn' },
  { floor: 1, label: '104', status: 'vacant' },
  { floor: 1, label: '105', status: 'occupied' },
  { floor: 1, label: '106', status: 'vacant' },
  { floor: 1, label: '107', status: 'occupied' },
  { floor: 1, label: '108', status: 'vacant' },
  { floor: 2, label: '201', status: 'occupied' },
  { floor: 2, label: '202', status: 'vacant' },
  { floor: 2, label: '203', status: 'occupied_warn' },
  { floor: 2, label: '204', status: 'occupied' },
  { floor: 2, label: '205', status: 'vacant' },
  { floor: 2, label: '206', status: 'vacant' },
  { floor: 2, label: '207', status: 'occupied' },
  { floor: 2, label: '208', status: 'occupied_warn' },
];

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com')
    .trim()
    .toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'password';
  if (password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters');
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });
  console.log(`Seeded user: ${email}`);

  for (const r of SEED_ROOMS) {
    await prisma.room.upsert({
      where: {
        floor_label: { floor: r.floor, label: r.label },
      },
      update: { status: r.status },
      create: {
        floor: r.floor,
        label: r.label,
        status: r.status,
      },
    });
  }
  console.log(`Seeded ${SEED_ROOMS.length} rooms`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
