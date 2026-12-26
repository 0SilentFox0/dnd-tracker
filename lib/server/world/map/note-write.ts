import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { noteInclude } from '@/lib/server/world/map/note-store';
import type { WorldNote } from '@/types/campaign/world';

type NoteVisibility = WorldNote['visibility'];

type NoteAccess = { id: string; authorUserId: string; visibility: string };

/** `moderates`: may act on a public note of somebody else (a DM who deletes one). */
type NoteEditor = { userId: string; moderates: boolean };

export const noteNotFound = () =>
    new ContentError(API_ERRORS.WORLD_NOTE_NOT_FOUND, 404);

const noteForbidden = () =>
    new ContentError(API_ERRORS.WORLD_NOTE_FORBIDDEN, 403);

export function assertNoteAccess(note: NoteAccess, editor: NoteEditor): void {
    if (note.authorUserId === editor.userId) return;

    if (note.visibility === 'private') throw noteNotFound();

    if (!editor.moderates) throw noteForbidden();
}

export async function requireNote(
    campaignId: string,
    noteId: string,
    editor: NoteEditor
) {
    const note = await prisma.worldNote.findUnique({
        where: { id: noteId },
        include: {
            ...noteInclude,
            marker: {
                select: { mapId: true, map: { select: { campaignId: true } } },
            },
        },
    });

    if (note?.marker.map.campaignId !== campaignId) throw noteNotFound();

    assertNoteAccess(note, editor);

    return note;
}

/** The notes of a DM are public. */
export function assertNoteVisibility(
    visibility: NoteVisibility | undefined,
    isDM: boolean
): void {
    if (isDM && visibility === 'private') throw noteForbidden();
}

export const createWorldNote = (data: Prisma.WorldNoteUncheckedCreateInput) =>
    prisma.worldNote.create({ data, include: noteInclude });

/** `announced`: some player may see the difference. */
export async function updateWorldNote(
    note: NoteAccess,
    data: { text?: string; visibility?: NoteVisibility },
    isDM: boolean
) {
    assertNoteVisibility(data.visibility, isDM);

    const row = await prisma.worldNote.update({
        where: { id: note.id },
        data,
        include: noteInclude,
    });

    return {
        row,
        announced: note.visibility === 'public' || row.visibility === 'public',
    };
}

export async function deleteWorldNote(
    note: NoteAccess
): Promise<{ announced: boolean }> {
    await prisma.worldNote.delete({ where: { id: note.id } });

    return { announced: note.visibility === 'public' };
}
