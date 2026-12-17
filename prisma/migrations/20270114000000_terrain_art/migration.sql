-- CreateTable
CREATE TABLE "terrain_art" (
    "id" TEXT NOT NULL,
    "world_map_id" TEXT,
    "battle_map_id" TEXT,
    "scene" JSONB NOT NULL,
    "scene_version" INTEGER NOT NULL DEFAULT 1,
    "baked_url" TEXT,
    "baked_scene_version" INTEGER,
    "anim_url" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "terrain_art_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "terrain_art_one_owner" CHECK (("world_map_id" IS NULL) <> ("battle_map_id" IS NULL))
);

-- CreateIndex
CREATE UNIQUE INDEX "terrain_art_world_map_id_key" ON "terrain_art"("world_map_id");

-- CreateIndex
CREATE UNIQUE INDEX "terrain_art_battle_map_id_key" ON "terrain_art"("battle_map_id");

-- AddForeignKey
ALTER TABLE "terrain_art" ADD CONSTRAINT "terrain_art_world_map_id_fkey" FOREIGN KEY ("world_map_id") REFERENCES "world_maps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terrain_art" ADD CONSTRAINT "terrain_art_battle_map_id_fkey" FOREIGN KEY ("battle_map_id") REFERENCES "battle_maps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "terrain_art" ENABLE ROW LEVEL SECURITY;
