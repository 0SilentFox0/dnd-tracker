-- CreateTable
CREATE TABLE "world_location_pages" (
    "id" TEXT NOT NULL,
    "markerId" TEXT NOT NULL,
    "bannerUrl" TEXT,
    "gallery" JSONB NOT NULL DEFAULT '[]',
    "kind" TEXT,
    "lore" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    "facts" JSONB NOT NULL DEFAULT '{"tags":[],"fields":[],"text":{"type":"doc","content":[]}}',
    "inside" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    "battleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "trackIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rollTables" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "world_location_pages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "world_location_pages_markerId_key" ON "world_location_pages"("markerId");

-- AddForeignKey
ALTER TABLE "world_location_pages" ADD CONSTRAINT "world_location_pages_markerId_fkey" FOREIGN KEY ("markerId") REFERENCES "world_markers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "world_location_pages" ENABLE ROW LEVEL SECURITY;
