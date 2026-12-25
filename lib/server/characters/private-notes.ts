import type { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';

/**
 * Hero notes are read by their author, and only while the author controls the hero: nobody else, the DM included.
 * A row without an author belongs to its controller. Heroes of others are absent from the map.
 */
export async function readOwnNotes(
    viewerId: string,
    heroIds: readonly string[]
): Promise<ReadonlyMap<string, string | null>> {
    if (!heroIds.length) return new Map();

    const rows = await prisma.character.findMany({
        where: { id: { in: [...heroIds] }, controlledBy: viewerId },
        select: { id: true, notes: true, notesAuthorId: true },
    });

    return new Map(
        rows.map((row) => [
            row.id,
            (row.notesAuthorId ?? viewerId) === viewerId ? row.notes : null,
        ])
    );
}

/** An empty text clears only the writer's own notes: the ones of the controller before are not shown, so not cleared by mistake. */
export async function saveOwnNotes(
    writerId: string,
    heroId: string,
    text: string
) {
    const own = { OR: [{ notesAuthorId: null }, { notesAuthorId: writerId }] };

    await prisma.character.updateMany({
        where: { id: heroId, ...(!text && own) },
        data: { notes: text || null, notesAuthorId: text ? writerId : null },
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

export const eraseNotesOf = (tx: Prisma.TransactionClient, userId: string) =>
    tx.character.updateMany({
        where: {
            OR: [
                { notesAuthorId: userId },
                { notesAuthorId: null, controlledBy: userId },
            ],
        },
        data: { notes: null, notesAuthorId: null },
    });
