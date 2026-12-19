-- CreateTable
CREATE TABLE "Tournament" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "venue" TEXT NOT NULL DEFAULT '',
    "modality" TEXT NOT NULL,
    "raceTo" INTEGER NOT NULL,
    "bracketSize" INTEGER NOT NULL,
    "resetFinal" BOOLEAN NOT NULL DEFAULT false,
    "resetTriggered" BOOLEAN NOT NULL DEFAULT false,
    "bolsaGarantizada" INTEGER,
    "entradas" INTEGER,
    "bolsaAcumulada" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "championId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tournament_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nickname" TEXT,
    "phone" TEXT,
    "seed" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "matchKey" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "roundIndex" INTEGER NOT NULL,
    "roundCode" TEXT NOT NULL,
    "matchIndex" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "columnLabel" TEXT NOT NULL,
    "scoreToken" TEXT NOT NULL,
    "slot0PlayerId" TEXT,
    "slot0Bye" BOOLEAN NOT NULL DEFAULT false,
    "slot1PlayerId" TEXT,
    "slot1Bye" BOOLEAN NOT NULL DEFAULT false,
    "score0" INTEGER,
    "score1" INTEGER,
    "winnerId" TEXT,
    "winnerBye" BOOLEAN NOT NULL DEFAULT false,
    "auto" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "tableNumber" TEXT,
    "timerStartedAt" TIMESTAMP(3),
    "timerAccumulatedMs" INTEGER NOT NULL DEFAULT 0,
    "timerRunning" BOOLEAN NOT NULL DEFAULT false,
    "durationMs" INTEGER,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prize" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "amount" INTEGER,

    CONSTRAINT "Prize_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Player_tournamentId_idx" ON "Player"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "Match_scoreToken_key" ON "Match"("scoreToken");

-- CreateIndex
CREATE INDEX "Match_tournamentId_idx" ON "Match"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "Match_tournamentId_matchKey_key" ON "Match"("tournamentId", "matchKey");

-- CreateIndex
CREATE UNIQUE INDEX "Prize_tournamentId_position_key" ON "Prize"("tournamentId", "position");

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prize" ADD CONSTRAINT "Prize_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;
