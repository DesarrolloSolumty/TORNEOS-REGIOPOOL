UPDATE "Match"
SET "tableAssignedAt" = COALESCE("timerStartedAt", CURRENT_TIMESTAMP)
WHERE "status" = 'live' AND "tableNumber" IS NOT NULL AND "tableAssignedAt" IS NULL;
