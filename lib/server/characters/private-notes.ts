import type { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { lockCharacters } from '@/lib/server/characters/lock';

/** For a query that takes the rest of a hero row: the notes stay in the database */
export const WITHOUT_NOTES = {
    notes: true,
    notesAuthorId: true,
} satisfies Prisma.CharacterOmit;

/**
 * Hero notes are read by their author, and only while the author controls the hero: nobody else, the DM included.
 * A row without an author belongs to its controller. Notes another writer replaced stay in `keptNotes` for their author.
 * Heroes of others are absent from the map.
 */
export async function readOwnNotes(
    viewerId: string,
    heroIds: readonly string[]
): Promise<ReadonlyMap<string, string | null>> {
    if (!heroIds.length) return new Map();

    const rows = await prisma.character.findMany({
        where: { id: { in: [...heroIds] }, controlledBy: viewerId },
        select: {
            id: true,
            notes: true,
            notesAuthorId: true,
            keptNotes: {
                where: { authorId: viewerId },
                select: { text: true },
            },
        },
    });

    return new Map(
        rows.map((row) => [
            row.id,
            (row.notesAuthorId ?? viewerId) === viewerId
                ? row.notes
                : (row.keptNotes[0]?.text ?? null),
        ])
    );
}

/** An empty text clears only the writer's own notes; a new text moves the notes of the one before aside. */
export async function saveOwnNotes(
    writerId: string,
    heroId: string,
    text: string
) {
    const own = { OR: [{ notesAuthorId: null }, { notesAuthorId: writerId }] };

    await prisma.$transaction(async (tx) => {
        await lockCharacters(tx, [heroId]);

        if (text)
            await tx.$executeRaw`
                INSERT INTO character_kept_notes (character_id, author_id, text)
                SELECT id, notes_author_id, notes FROM characters
                WHERE id = ${heroId} AND notes_author_id <> ${writerId} AND notes IS NOT NULL
                ON CONFLICT (character_id, author_id) DO UPDATE SET text = EXCLUDED.text`;

        await tx.characterKeptNote.deleteMany({
            where: { characterId: heroId, authorId: writerId },
        });
        await tx.character.updateMany({
            where: { id: heroId, ...(!text && own) },
            data: {
                notes: text || null,
                notesAuthorId: text ? writerId : null,
            },
        });
    });

    return text || null;
}

/** Runs before the hero changes hands, so that the notes stay with who wrote them. */
export const keepNotesWithAuthor = (
    tx: Prisma.TransactionClient,
    heroId: string,
    controllerId: string
) =>
    tx.character.updateMany({
        where: { id: heroId, notesAuthorId: null, notes: { not: null } },
        data: { notesAuthorId: controllerId },
    });

export async function eraseNotesOf(
    tx: Prisma.TransactionClient,
    userId: string
) {
    await tx.characterKeptNote.deleteMany({ where: { authorId: userId } });
    await tx.character.updateMany({
        where: {
            OR: [
                { notesAuthorId: userId },
                { notesAuthorId: null, controlledBy: userId },
            ],
        },
        data: { notes: null, notesAuthorId: null },
    });
}
