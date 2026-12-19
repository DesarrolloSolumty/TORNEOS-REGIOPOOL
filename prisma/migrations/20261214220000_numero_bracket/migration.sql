-- AlterTable
ALTER TABLE "Player" ADD COLUMN "bracketNumber" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Player_tournamentId_bracketNumber_key" ON "Player"("tournamentId", "bracketNumber");
