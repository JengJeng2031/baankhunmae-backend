'use strict';

/**
 * Runs before `prisma migrate deploy`. Prisma P1012 is cryptic when DATABASE_URL
 * is empty or not a postgres URL (e.g. broken Railway variable reference).
 */
const raw = process.env.DATABASE_URL;
if (raw == null || String(raw).trim() === '') {
  console.error(
    '[check-prisma-database-url] DATABASE_URL is missing or empty.\n' +
      'On Railway (backend service → Variables): add DATABASE_URL as a **reference**\n' +
      'to your Postgres service’s DATABASE_URL (private URL starting with postgresql://).',
  );
  process.exit(1);
}

const url = String(raw).trim();
if (!url.startsWith('postgresql://') && !url.startsWith('postgres://')) {
  console.error(
    '[check-prisma-database-url] DATABASE_URL must start with postgresql:// or postgres:// (Prisma P1012).',
  );
  console.error(
    '[check-prisma-database-url] length=%s prefix=%s',
    url.length,
    JSON.stringify(url.slice(0, 32)),
  );
  process.exit(1);
}

process.exit(0);
