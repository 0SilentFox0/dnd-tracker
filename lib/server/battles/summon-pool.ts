import type { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db';
import {
    normalizedGroup,
    type PoolRequest,
    type SummonPool,
} from '@/lib/utils/battle/summon/ability-summons';
import { withStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';

const RACE_SELECT = {
    id: true,
    campaignId: true,
    name: true,
    abilities: true,
    passiveAbility: true,
} satisfies Prisma.RaceSelect;

/** Units of the wanted level and race; a request without a group means units without a race, which the caller picks out. */
async function groupFilters(
    campaignId: string,
    groups: PoolRequest['groups']
): Promise<Prisma.UnitWhereInput[]> {
    const byName = groups.some(({ group }) => normalizedGroup(group))
        ? await prisma.race.findMany({
              where: { campaignId },
              select: { id: true, name: true },
          })
        : [];

    return groups.flatMap(({ group, tier: level }) => {
        const name = normalizedGroup(group);

        if (level === undefined) return [];

        if (!name) return [{ level }];

        const ids = byName
            .filter((race) => normalizedGroup(race.name) === name)
            .map((race) => race.id);

        return ids.length ? [{ level, raceId: { in: ids } }] : [];
    });
}

/** Only the candidates: the whole library is most of a megabyte, read under the campaign lock. */
export async function loadSummonPool(
    campaignId: string,
    { unitIds, groups, withRaces }: PoolRequest
): Promise<SummonPool> {
    const wanted = [
        ...(unitIds.length ? [{ id: { in: unitIds } }] : []),
        ...(await groupFilters(campaignId, groups)),
    ];

    if (wanted.length === 0) return { units: [], races: [] };

    const units = await prisma.unit.findMany({
        where: { campaignId, OR: wanted },
        omit: { createdAt: true },
    });

    const raceIds = withRaces
        ? [...new Set(units.flatMap((u) => u.raceId ?? []))]
        : [];

    const races = raceIds.length
        ? await prisma.race.findMany({
              where: { campaignId, id: { in: raceIds } },
              select: RACE_SELECT,
          })
        : [];

    return { units: units.map(withStoredColumns), races };
}
