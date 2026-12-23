-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN "tableCount" INTEGER;
ALTER TABLE "Tournament" ADD COLUMN "autoAssignTables" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Player" ADD COLUMN "email" TEXT;
