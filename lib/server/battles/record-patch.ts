import type { BattleScene as BattleRow, Prisma } from '@prisma/client';

import { BattleStatus } from '@/lib/constants/battle';
import { fromJson } from '@/lib/utils/common/json';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { BattleScene } from '@/types/api';
import type { BattleMapConfig } from '@/types/battle-grid';

type StartZones = BattleMapConfig['startZones'];

const PLAIN_FIELDS = [
    'name',
    'description',
    'participants',
    'turnTimerSeconds',
] as const;

type PlainField = (typeof PLAIN_FIELDS)[number];

/** The answer of a battle PATCH: only the fields it gave a new value, `null` removes one */
export interface BattleRecordPatch {
    id: string;
    version: number;
    changed: {
        [K in PlainField]?: NonNullable<BattleScene[K]> | null;
    } & { startZones?: StartZones | null };
}

const splitZones = (map: unknown) => {
    const { startZones, ...rest } = fromJson<Partial<BattleMapConfig>>(
        map ?? {}
    );

    return { startZones, rest };
};

/** What a PATCH changes in a stored battle. `mapChanged` means more than the start zones: the client cannot compose that map itself. */
export function recordChanges(
    row: Pick<BattleRow, PlainField | 'status' | 'map'>,
    fields: Partial<Record<PlainField, unknown>>,
    map: Prisma.InputJsonValue | null | undefined
): { changed: BattleRecordPatch['changed']; mapChanged: boolean } {
    const changed = Object.fromEntries(
        PLAIN_FIELDS.filter(
            (key) =>
                fields[key] !== undefined &&
                !jsonEqual(fields[key], row[key]) &&
                // the scene shows the setup list only until the start
                (key !== 'participants' || row.status === BattleStatus.PREPARED)
        ).map((key) => [key, fields[key]])
    ) as BattleRecordPatch['changed'];

    if (map === undefined) return { changed, mapChanged: false };

    const before = splitZones(row.map);

    const after = splitZones(map);

    if (!jsonEqual(before.startZones, after.startZones))
        changed.startZones = after.startZones ?? null;

    return {
        changed,
        mapChanged: !row.map !== !map || !jsonEqual(before.rest, after.rest),
    };
}
