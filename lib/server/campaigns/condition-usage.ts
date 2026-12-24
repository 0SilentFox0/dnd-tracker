import { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { visibleRows } from '@/lib/server/content/visible-rows';
import type { CustomConditionKey } from '@/lib/utils/abilities/schema/kinds';
import type { ConditionUsage } from '@/types/campaigns';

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

    const [
        battleRows,
        spells,
        units,
        skills,
        artifacts,
        artifactSets,
        classes,
        backgrounds,
        races,
        feats,
        statusEffects,
    ] = await Promise.all([
        db.$queryRaw<BattleRow[]>(Prisma.sql`
      SELECT bs.id, bs.name, bs.status, bp.snapshot->'basicInfo'->>'name' AS participant
      FROM battle_participants bp JOIN battle_scenes bs ON bs.id = bp."battleId"
      WHERE bs."campaignId" = ${campaignId} AND bs.status IN ('prepared', 'active') AND (bp.snapshot::text LIKE ${pattern} OR bp.state::text LIKE ${pattern})
      ORDER BY bs.name`),
        named('Spell', ['spellEffects', 'targeting']),
        named('Unit', ['abilities']),
        named('Skill', ['abilities']),
        named('Artifact', ['abilities', 'modifiers']),
        named('ArtifactSet', ['abilities', 'setBonus']),
        named('GameClass', ['features', 'subclasses']),
        named('Background', ['choices']),
        named('Race', ['abilities', 'choices', 'passiveAbility']),
        named('Feat', ['abilities', 'choices']),
        db.$queryRaw<NamedRow[]>(Prisma.sql`
      SELECT id, name FROM status_effects
      WHERE effects::text LIKE ${pattern}
      ORDER BY name`),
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
        spells,
        units,
        skills,
        artifacts,
        artifactSets,
        classes,
        backgrounds,
        races,
        feats,
        statusEffects,
    };
}
