import type { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db';
import type { NoteRow } from '@/lib/utils/world/visibility/player-view';
import type { WorldNote } from '@/types/campaign/world';

type NoteWithAuthor = {
    id: string;
    markerId: string;
    authorUserId: string;
    characterId: string | null;
    visibility: string;
    text: string;
    createdAt: Date;
    updatedAt: Date;
    author: { displayName: string };
};

export const noteInclude = {
    author: { select: { displayName: true } },
} as const;

export const toNoteRow = (n: NoteWithAuthor): NoteRow => ({
    id: n.id,
    markerId: n.markerId,
    authorUserId: n.authorUserId,
    authorName: n.author.displayName,
    characterId: n.characterId,
    visibility: n.visibility === 'private' ? 'private' : 'public',
    text: n.text,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
});

export const toNote = (n: NoteWithAuthor, userId: string): WorldNote => ({
    ...toNoteRow(n),
    mine: n.authorUserId === userId,
});

export async function listNoteRows(
    mapId: string | { in: string[] },
    where: Prisma.WorldNoteWhereInput = {}
): Promise<NoteRow[]> {
    const rows = await prisma.worldNote.findMany({
        where: { marker: { mapId }, ...where },
        include: noteInclude,
        orderBy: { createdAt: 'asc' },
    });

    return rows.map(toNoteRow);
}

export const listPublicMapNotes = async (
    mapId: string,
    userId: string
): Promise<WorldNote[]> =>
    (await listNoteRows(mapId, { visibility: 'public' })).map((n) => ({
        ...n,
        mine: n.authorUserId === userId,
    }));
