-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Tournament" ADD COLUMN "preAlertGamesRemaining" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Match" ADD COLUMN "assignedNotifiedAt" TIMESTAMP(3);
ALTER TABLE "Match" ADD COLUMN "preAlertNotifiedAt" TIMESTAMP(3);
