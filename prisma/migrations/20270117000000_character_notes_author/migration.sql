-- NULL: the notes belong to whoever controls the hero now
ALTER TABLE "characters" ADD COLUMN "notes_author_id" TEXT;
