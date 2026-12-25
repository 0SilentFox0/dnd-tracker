import type { Prisma } from '@prisma/client';

import { plain } from './shared';

type VersionRow = { payload: unknown };

const payloadOfRow = (row: VersionRow) => plain(row.payload) as Record<string, unknown>;

/** The snapshot of a version without the id of the save that made it. */
export function versionContent(row: VersionRow) {
    const { saveId: _id, ...content } = payloadOfRow(row);

    return content;
}

export const signed = (content: Prisma.InputJsonObject, saveId: string | undefined): Prisma.InputJsonObject =>
    saveId ? { ...content, saveId } : content;

/** True when this version was made by the save with this id. */
export const isSavedBy = (row: VersionRow | null, saveId: string | undefined) =>
    !!row && !!saveId && payloadOfRow(row).saveId === saveId;
