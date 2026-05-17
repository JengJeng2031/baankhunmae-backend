// @ts-nocheck — tsserver may still resolve `PrismaClient` like the `@prisma/client` stub; instance in `seed-client.ts` is the generated client (`npx prisma generate`). `npx tsc --noEmit` passes.
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { prisma } from './seed-client';

/** Avoid Prisma type imports here (seed runs in a separate TS context). */
const SEED_BUILDINGS: { id: 'b1' | 'b2'; code: string; name: string }[] = [
  { id: 'b1', code: 'อาคาร1', name: 'อาคาร 1' },
  { id: 'b2', code: 'อาคาร2', name: 'อาคาร 2' },
];

const SEED_ROOMS: {
  buildingId: 'b1' | 'b2';
  floor: number;
  label: string;
  status: 'vacant' | 'occupied' | 'occupied_warn';
  rentCycle: 'daily' | 'monthly';
  priceBaht: number;
}[] = [
  // อาคาร 1 (10 ห้อง): ห้อง 1-4 รายวัน, 5-10 รายเดือน
  { buildingId: 'b1', floor: 1, label: '101', status: 'vacant', rentCycle: 'daily', priceBaht: 500 },
  { buildingId: 'b1', floor: 1, label: '102', status: 'vacant', rentCycle: 'daily', priceBaht: 500 },
  { buildingId: 'b1', floor: 1, label: '103', status: 'vacant', rentCycle: 'daily', priceBaht: 550 },
  { buildingId: 'b1', floor: 1, label: '104', status: 'vacant', rentCycle: 'daily', priceBaht: 550 },
  { buildingId: 'b1', floor: 1, label: '105', status: 'vacant', rentCycle: 'monthly', priceBaht: 3500 },
  { buildingId: 'b1', floor: 1, label: '106', status: 'vacant', rentCycle: 'monthly', priceBaht: 4000 },
  { buildingId: 'b1', floor: 1, label: '107', status: 'vacant', rentCycle: 'monthly', priceBaht: 4000 },
  { buildingId: 'b1', floor: 1, label: '108', status: 'vacant', rentCycle: 'monthly', priceBaht: 3000 },
  { buildingId: 'b1', floor: 1, label: '109', status: 'vacant', rentCycle: 'monthly', priceBaht: 4000 },
  { buildingId: 'b1', floor: 1, label: '110', status: 'vacant', rentCycle: 'monthly', priceBaht: 3500 },

  // อาคาร 2 (10 ห้อง): ห้อง 1-5 = 2500, ห้อง 6-10 = 3000 (รายเดือน)
  { buildingId: 'b2', floor: 1, label: '201', status: 'vacant', rentCycle: 'monthly', priceBaht: 2500 },
  { buildingId: 'b2', floor: 1, label: '202', status: 'vacant', rentCycle: 'monthly', priceBaht: 2500 },
  { buildingId: 'b2', floor: 1, label: '203', status: 'vacant', rentCycle: 'monthly', priceBaht: 2500 },
  { buildingId: 'b2', floor: 1, label: '204', status: 'vacant', rentCycle: 'monthly', priceBaht: 2500 },
  { buildingId: 'b2', floor: 1, label: '205', status: 'vacant', rentCycle: 'monthly', priceBaht: 2500 },
  { buildingId: 'b2', floor: 1, label: '206', status: 'vacant', rentCycle: 'monthly', priceBaht: 3000 },
  { buildingId: 'b2', floor: 1, label: '207', status: 'vacant', rentCycle: 'monthly', priceBaht: 3000 },
  { buildingId: 'b2', floor: 1, label: '208', status: 'vacant', rentCycle: 'monthly', priceBaht: 3000 },
  { buildingId: 'b2', floor: 1, label: '209', status: 'vacant', rentCycle: 'monthly', priceBaht: 3000 },
  { buildingId: 'b2', floor: 1, label: '210', status: 'vacant', rentCycle: 'monthly', priceBaht: 3000 },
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
    update: { passwordHash, displayName: 'ผู้ดูแลระบบ' },
    create: { email, passwordHash, displayName: 'ผู้ดูแลระบบ' },
  });
  console.log(`Seeded user: ${email}`);

  for (const b of SEED_BUILDINGS) {
    await prisma.building.upsert({
      where: { id: b.id },
      update: { code: b.code, name: b.name },
      create: { id: b.id, code: b.code, name: b.name },
    });
  }
  console.log(`Seeded ${SEED_BUILDINGS.length} buildings`);

  for (const r of SEED_ROOMS) {
    await prisma.room.upsert({
      where: {
        buildingId_floor_label: {
          buildingId: r.buildingId,
          floor: r.floor,
          label: r.label,
        },
      },
      update: {
        status: r.status,
        rentCycle: r.rentCycle,
        priceBaht: r.priceBaht,
      },
      create: {
        buildingId: r.buildingId,
        floor: r.floor,
        label: r.label,
        status: r.status,
        rentCycle: r.rentCycle,
        priceBaht: r.priceBaht,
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
