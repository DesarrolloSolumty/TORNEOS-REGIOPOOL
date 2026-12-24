-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN "format" TEXT NOT NULL DEFAULT 'double_elimination';
ALTER TABLE "Tournament" ADD COLUMN "raceToGroups" INTEGER;
ALTER TABLE "Tournament" ADD COLUMN "raceToKnockout" INTEGER;

-- AlterTable
ALTER TABLE "Match" ADD COLUMN "groupCode" TEXT;
ALTER TABLE "Match" ADD COLUMN "bracket" TEXT;
