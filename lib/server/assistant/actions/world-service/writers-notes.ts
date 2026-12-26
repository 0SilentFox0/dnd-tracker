import {
    createPublicWorldNoteSchema,
    updatePublicWorldNoteSchema,
} from './inputs';
import { requireOwnedMarker } from './state-common';
import { noteRef, WriteArgs, WriteResult } from './writers-maps';

import 'server-only';
import { toNote } from '@/lib/server/world/map/note-store';
import {
    createWorldNote,
    deleteWorldNote,
    requireNote,
    updateWorldNote,
} from '@/lib/server/world/map/note-write';

export async function writeNotesCreate({
    ctx,
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const { userId } = ctx.caller.actor;

    const { markerId, ...note } = createPublicWorldNoteSchema.parse(input);

    const marker = await requireOwnedMarker(campaignId, markerId);

    const row = await createWorldNote({
        ...note,
        markerId: marker.id,
        authorUserId: userId,
    });

    emitWorldChanged(marker.mapId);

    return { data: toNote(row, userId), affected: [noteRef(row.id)] };
}

export async function writeNotesUpdate({
    ctx,
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const { userId } = ctx.caller.actor;

    const note = await requireNote(campaignId, String(input.noteId), {
        userId,
        moderates: false,
    });

    const { row, announced } = await updateWorldNote(
        note,
        updatePublicWorldNoteSchema.parse(input.patch),
        true
    );

    if (announced) emitWorldChanged(note.marker.mapId);

    return { data: toNote(row, userId), affected: [noteRef(note.id)] };
}

export async function writeNotesDelete({
    ctx,
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const note = await requireNote(campaignId, String(input.noteId), {
        userId: ctx.caller.actor.userId,
        moderates: true,
    });

    const { announced } = await deleteWorldNote(note);

    if (announced) emitWorldChanged(note.marker.mapId);

    return { data: { ok: true }, affected: [noteRef(note.id)] };
}
