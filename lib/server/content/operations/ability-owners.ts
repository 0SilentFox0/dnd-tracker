import type { OperationContext } from './context';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { isKindActive } from '@/lib/server/content/kind-active';
import { systemContent } from '@/lib/server/systems/registry';
import { OwnerKind, readAbilities } from '@/lib/utils/abilities/read';
import type { Actor } from '@/lib/utils/api/access/actor';
import { byName } from '@/lib/utils/common/format/text';

type SourceRow = { id: string; name: string };

type AbilitySource = {
    source: string;
    contentKind: string;
    order: number;
    load(where: { campaignId: string }): Promise<SourceRow[]>;
};

const CORE_ABILITY_SOURCES: readonly AbilitySource[] = [
    {
        source: 'race',
        contentKind: 'races',
        order: 20,
        load: (where) =>
            prisma.race.findMany({ where, select: { id: true, name: true } }),
    },
    {
        source: 'artifact',
        contentKind: 'artifacts',
        order: 30,
        load: (where) =>
            prisma.artifact.findMany({
                where,
                select: { id: true, name: true },
            }),
    },
    {
        source: 'unit',
        contentKind: 'units',
        order: 50,
        load: (where) =>
            prisma.unit.findMany({ where, select: { id: true, name: true } }),
    },
    {
        source: 'feat',
        contentKind: 'feats',
        order: 70,
        load: (where) =>
            prisma.feat.findMany({ where, select: { id: true, name: true } }),
    },
];

const abilitySources = (): AbilitySource[] =>
    [
        ...CORE_ABILITY_SOURCES,
        ...Object.entries(systemContent('abilityOwners')).map(
            ([source, owner]) => ({ source, ...owner })
        ),
    ].sort((a, b) => a.order - b.order);

async function owner(kind: OwnerKind, actor: Actor, ownerId: string) {
    const where = { id: ownerId, campaignId: actor.campaignId };

    switch (kind) {
        case OwnerKind.RACE:
            return prisma.race.findFirst({ where });
        case OwnerKind.ARTIFACT:
            return prisma.artifact.findFirst({ where });
        case OwnerKind.UNIT:
            return prisma.unit.findFirst({ where });
        case OwnerKind.FEAT:
            return prisma.feat.findFirst({ where });
        default:
            return systemContent('abilityOwners')[kind]?.find(where);
    }
}

export async function listAbilitySources(ctx: OperationContext) {
    const { actor } = ctx;

    const where = { campaignId: actor.campaignId };

    const groups = await Promise.all(
        abilitySources().map(async (s) =>
            (await isKindActive(s.contentKind, actor))
                ? { kind: s.source, rows: await s.load(where) }
                : { kind: s.source, rows: [] }
        )
    );

    return {
        sources: groups.flatMap(({ kind, rows }) =>
            rows
                .map((row) => ({
                    kind,
                    id: row.id,
                    name: row.name,
                }))
                .sort(byName)
        ),
    };
}

export async function abilityGet(ctx: OperationContext) {
    const { actor, input, param } = ctx;

    const kind = input.kind as OwnerKind;

    const row = await owner(kind, actor, param('ownerId'));

    if (!row) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    return { abilities: readAbilities(kind, row).abilities };
}
