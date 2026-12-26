import { Prisma } from '@prisma/client';

import type { ParticipantUpdate } from '@/lib/utils/battle/store/diff-participants';
import type { ParticipantColumns } from '@/lib/utils/battle/store/types';
import { MODULE_COLUMN_SQL_TYPES } from '@/lib/utils/rules/systems/columns/participant-columns';

type UpdatableColumn = Exclude<keyof ParticipantColumns, 'id'>;

const COLUMN_SQL_TYPES: Record<UpdatableColumn, 'text' | 'int' | 'boolean'> = {
    sourceType: 'text',
    sourceId: 'text',
    side: 'text',
    controlledBy: 'text',
    orderIndex: 'int',
    isPending: 'boolean',
    extraTurnOf: 'text',
    currentHp: 'int',
    tempHp: 'int',
    maxHp: 'int',
    ...MODULE_COLUMN_SQL_TYPES,
    status: 'text',
    initiative: 'int',
    hasUsedAction: 'boolean',
    hasUsedBonusAction: 'boolean',
    hasUsedReaction: 'boolean',
    hasExtraTurn: 'boolean',
};

const UPDATABLE_COLUMNS = Object.keys(COLUMN_SQL_TYPES) as UpdatableColumn[];

const quoted = (name: string) => Prisma.raw(`"${name}"`);

// single UPDATE ... FROM (VALUES ...) without RETURNING: query count does not grow with participants
export function updateParticipantsSql(
    battleId: string,
    updates: ParticipantUpdate[]
): Prisma.Sql {
    const rows = updates.map(({ next, snapshotChanged }) => {
        const values = UPDATABLE_COLUMNS.map(
            (c) =>
                Prisma.sql`${next.columns[c]}::${Prisma.raw(COLUMN_SQL_TYPES[c])}`
        );

        return Prisma.sql`(${next.columns.id}, ${Prisma.join(values)}, ${JSON.stringify(next.state)}::jsonb, ${
            snapshotChanged ? JSON.stringify(next.snapshot) : null
        }::jsonb, ${snapshotChanged ? next.snapshotHash : null}::text)`;
    });

    const assignments = UPDATABLE_COLUMNS.map(
        (c) => Prisma.sql`${quoted(c)} = v.${quoted(c)}`
    );

    return Prisma.sql`
    UPDATE battle_participants AS p SET
      ${Prisma.join(assignments)},
      state = v.state,
      snapshot = COALESCE(v.snapshot, p.snapshot),
      "snapshotHash" = COALESCE(v."snapshotHash", p."snapshotHash")
    FROM (VALUES ${Prisma.join(rows)}) AS v(id, ${Prisma.join(UPDATABLE_COLUMNS.map(quoted))}, state, snapshot, "snapshotHash")
    WHERE p.id = v.id AND p."battleId" = ${battleId}
  `;
}
