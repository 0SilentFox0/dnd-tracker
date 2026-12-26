import { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { visibleRows } from '@/lib/server/content/visible-rows';
import type { CustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import { MODULE_CONTENT_TABLES } from '@/lib/utils/rules/systems/content-tables';
import type { ConditionUsage } from '@/types/campaign/campaigns';

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

interface BattleRow {
    id: string;
    name: string;
    status: string;
    participant: string | null;
}

interface NamedRow {
    id: string;
    name: string;
}

const EFFECT_TABLES = [
    {
        key: 'spells',
        model: 'Spell',
        effectColumns: ['spellEffects', 'targeting'],
    },
    { key: 'units', model: 'Unit', effectColumns: ['abilities'] },
    {
        key: 'artifacts',
        model: 'Artifact',
        effectColumns: ['abilities', 'modifiers'],
    },
    {
        key: 'races',
        model: 'Race',
        effectColumns: ['abilities', 'choices', 'passiveAbility'],
    },
    { key: 'feats', model: 'Feat', effectColumns: ['abilities', 'choices'] },
    ...MODULE_CONTENT_TABLES.flatMap(({ key, model, effectColumns }) =>
        effectColumns ? [{ key, model, effectColumns }] : []
    ),
];

export async function findCustomConditionUsage(
    campaignId: string,
    key: CustomConditionKey,
    db: Db = prisma
): Promise<ConditionUsage> {
    const pattern = `%"${key}"%`;

    const named = (model: string, columns: readonly string[]) => {
        const where = Prisma.join(
            columns.map(
                (column) =>
                    Prisma.sql`t.${Prisma.raw(`"${column}"`)}::text LIKE ${pattern}`
            ),
            ' OR '
        );

        return db.$queryRaw<NamedRow[]>(
            Prisma.sql`${visibleRows(model, campaignId, { where, columns: ['name'] })} ORDER BY name`
        );
    };

    const [battleRows, statusEffects, ...content] = await Promise.all([
        db.$queryRaw<BattleRow[]>(Prisma.sql`
      SELECT bs.id, bs.name, bs.status, bp.snapshot->'basicInfo'->>'name' AS participant
      FROM battle_participants bp JOIN battle_scenes bs ON bs.id = bp."battleId"
      WHERE bs."campaignId" = ${campaignId} AND bs.status IN ('prepared', 'active') AND (bp.snapshot::text LIKE ${pattern} OR bp.state::text LIKE ${pattern})
      ORDER BY bs.name`),
        db.$queryRaw<NamedRow[]>(Prisma.sql`
      SELECT id, name FROM status_effects
      WHERE effects::text LIKE ${pattern}
      ORDER BY name`),
        ...EFFECT_TABLES.map(async ({ key: table, model, effectColumns }) => [
            table,
            await named(model, effectColumns),
        ]),
    ]);

    const battles = new Map<string, ConditionUsage['battles'][number]>();

    for (const row of battleRows) {
        const entry = battles.get(row.id) ?? {
            id: row.id,
            name: row.name,
            status: row.status,
            participants: [],
        };

        if (row.participant) entry.participants.push(row.participant);

        battles.set(row.id, entry);
    }

    return {
        battles: [...battles.values()],
        statusEffects,
        ...(Object.fromEntries(content) as Omit<
            ConditionUsage,
            'battles' | 'statusEffects'
        >),
    };
}
