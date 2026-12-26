-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CatalogItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "gives" TEXT NOT NULL,
    "limits" TEXT NOT NULL DEFAULT '',
    "duration" TEXT NOT NULL DEFAULT '',
    "longTerm" BOOLEAN NOT NULL DEFAULT false,
    "cardNeeded" TEXT NOT NULL DEFAULT 'unknown',
    "minAge" INTEGER,
    "parentConsent" TEXT NOT NULL DEFAULT 'unknown',
    "ageNote" TEXT NOT NULL DEFAULT '',
    "officialUrl" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL DEFAULT '',
    "checkedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "alternativeSlug" TEXT NOT NULL DEFAULT '',
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CatalogItem" ("ageNote", "alternativeSlug", "cardNeeded", "category", "checkedAt", "createdAt", "duration", "gives", "hidden", "id", "limits", "longTerm", "minAge", "name", "officialUrl", "parentConsent", "slug", "sourceUrl", "status", "summary", "updatedAt") SELECT "ageNote", "alternativeSlug", "cardNeeded", "category", "checkedAt", "createdAt", "duration", "gives", "hidden", "id", "limits", "longTerm", "minAge", "name", "officialUrl", "parentConsent", "slug", "sourceUrl", "status", "summary", "updatedAt" FROM "CatalogItem";
DROP TABLE "CatalogItem";
ALTER TABLE "new_CatalogItem" RENAME TO "CatalogItem";
CREATE UNIQUE INDEX "CatalogItem_slug_key" ON "CatalogItem"("slug");
CREATE INDEX "CatalogItem_category_idx" ON "CatalogItem"("category");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

