-- NULL: the notes belong to whoever controls the hero now
ALTER TABLE "characters" ADD COLUMN "notes_author_id" TEXT;

-- notes of an author whom a later writer replaced on the hero; the author reads them again with the hero
CREATE TABLE "character_kept_notes" (
    "character_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    CONSTRAINT "character_kept_notes_pkey" PRIMARY KEY ("character_id", "author_id"),
    CONSTRAINT "character_kept_notes_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "character_kept_notes" ENABLE ROW LEVEL SECURITY;
