-- One-time recovery: baseline migration failed partway (duplicate object on re-deploy).
-- Run in Railway Postgres "Query" (or psql) on THIS database only — drops app tables/types from baseline.
-- Then: `npm run db:migrate:resolve:baseline-rolled-back` → redeploy OR `npm run db:migrate:deploy` locally with prod DATABASE_URL.
-- Order respects FK chains.
DROP TABLE IF EXISTS "VehiclePhoto" CASCADE;
DROP TABLE IF EXISTS "Vehicle" CASCADE;
DROP TABLE IF EXISTS "Rental" CASCADE;
DROP TABLE IF EXISTS "RenterDocument" CASCADE;
DROP TABLE IF EXISTS "Room" CASCADE;
DROP TABLE IF EXISTS "Renter" CASCADE;
DROP TABLE IF EXISTS "Building" CASCADE;
DROP TABLE IF EXISTS "User" CASCADE;
DROP TYPE IF EXISTS "VehicleType" CASCADE;
DROP TYPE IF EXISTS "TitleTh" CASCADE;
DROP TYPE IF EXISTS "RentCycle" CASCADE;
DROP TYPE IF EXISTS "RoomStatus" CASCADE;
