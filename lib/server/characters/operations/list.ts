import type { Prisma } from '@prisma/client';
import { z } from 'zod';

import {
    characterHandler,
    defineCharacterOperation,
    memberScope,
} from '../operation-runner';
import { type BakedStats, bakedStatsFor } from './list-baked-stats';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CharacterStatus,
    type CharacterStatusValue,
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { loadHeroRoles } from '@/lib/server/characters/core/read/hero-roles';
import { ContentError } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { hideScales } from '@/lib/utils/characters/resources/scales';
import { withOwnStarts } from '@/lib/utils/rules/scales/own-start';
import {
    type RuleSystemDefinition,
    ruleSystemOf,
} from '@/lib/utils/rules/systems';
import { flattenStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';
import {
    readStoredColumn,
    STORED_COLUMN,
} from '@/lib/utils/rules/systems/columns/stored-columns';

const COMPACT_SELECT = {
    id: true,
    campaignId: true,
    type: true,
    controlledBy: true,
    name: true,
    level: true,
    class: true,
    race: true,
    avatar: true,
} as const;

const LIST_SELECT = {
    ...COMPACT_SELECT,
    subrace: true,
    constitution: true,
    archetype: true,
    classes: true,
    armorClass: true,
    initiative: true,
    experience: true,
    resources: true,
    characteristics: true,
    user: { select: { displayName: true } },
} as const;

type ListRow = LedgerRow & { id: string } & Record<string, unknown>;

type LedgerRow = { characteristics?: unknown; controlledBy?: string | null };

export const redactListedLedgers = <T extends LedgerRow>(
    rows: T[],
    viewer: { userId?: string; isDM: boolean },
    system: RuleSystemDefinition
): T[] => {
    const { redact } = system.characteristics;

    if (!redact) return rows;

    return rows.map((row) =>
        row.characteristics
            ? {
                  ...row,
                  characteristics: redact(row.characteristics, {
                      isDM: viewer.isDM,
                      isOwner:
                          !!viewer.userId && row.controlledBy === viewer.userId,
                  }),
              }
            : row
    );
};

const listSchema = z.object({
    type: z.string().nullish(),
    compact: z.boolean().optional(),
    status: z.string().nullish(),
    maxHp: z.boolean().optional(),
});

async function fetchRows({
    where,
    select,
    withBaked,
    campaignId,
}: {
    where: Prisma.CharacterWhereInput;
    select: Prisma.CharacterSelect;
    withBaked: boolean;
    campaignId: string;
}): Promise<{
    rows: ListRow[];
    baked: Awaited<ReturnType<typeof bakedStatsFor>> | null;
}> {
    const orderBy = { createdAt: 'desc' } as const;

    if (!withBaked)
        return {
            rows: await prisma.character.findMany({ where, select, orderBy }),
            baked: null,
        };

    const fetched = await prisma.character.findMany({
        where,
        include: { inventory: true, user: LIST_SELECT.user },
        orderBy,
    });

    return {
        rows: fetched.map(
            (row: ListRow) =>
                Object.fromEntries(
                    Object.keys(select).map((k) => [k, row[k]])
                ) as ListRow
        ),
        baked: await bakedStatsFor(campaignId, fetched),
    };
}

function listedStats(stats: BakedStats | undefined) {
    if (!stats) return null;

    const { speed: _speed, ...listed } = stats;

    return listed;
}

export const listOperation = defineCharacterOperation({
    name: 'list',
    action: 'list characters',
    schema: listSchema,
    unlocked: true,
    gate: memberScope,
    query: ({ searchParams }) => ({
        type: searchParams.get('type'),
        compact:
            searchParams.get('compact') === '1' ||
            searchParams.get('compact') === 'true',
        status: searchParams.get('status'),
        maxHp: searchParams.get('maxHp') === '1',
    }),
    run: async ({ access, campaignId }, { type, compact, status, maxHp }) => {
        const pending = status === CharacterStatus.PENDING;

        if (pending && !access.isDM)
            throw new ContentError(API_ERRORS.FORBIDDEN, 403);

        const where: {
            campaignId: string;
            status: CharacterStatusValue;
            type?: CharacterTypeValue;
        } = {
            campaignId,
            status: pending ? CharacterStatus.PENDING : CharacterStatus.ACTIVE,
        };

        if (!access.isDM) where.type = CharacterType.PLAYER;
        else if (
            type === CharacterType.PLAYER ||
            type === CharacterType.NPC_HERO
        )
            where.type = type;

        const orderBy = { createdAt: 'desc' } as const;

        if (compact)
            return prisma.character.findMany({
                where,
                select: COMPACT_SELECT,
                orderBy,
            });

        const token = ruleSystemOf(access.campaign.rules).combat.rerollToken;

        const { rows, baked } = await fetchRows({
            where,
            select: pending
                ? { ...LIST_SELECT, reviewNote: true }
                : LIST_SELECT,
            withBaked: !!maxHp && access.isDM && !pending,
            campaignId,
        });

        const visible = access.isDM
            ? rows
            : rows.map((row) => hideScales(row, access.campaign.rules));

        const shown = redactListedLedgers(
            visible.map((row) => ({
                ...row,
                ...(token && {
                    inspiration:
                        readStoredColumn(
                            access.campaign.rules,
                            row,
                            STORED_COLUMN.inspiration,
                            'boolean'
                        ) ?? false,
                }),
            })),
            access,
            ruleSystemOf(access.campaign.rules)
        );

        // from the redacted rows: a role must not tell a player what the system hides
        const roles = await loadHeroRoles(
            access.campaign.rules,
            campaignId,
            shown
        );

        const flat = shown.map((row) =>
            flattenStoredColumns(withOwnStarts(row))
        );

        return flat.map((row) => ({
            ...row,
            ...listedStats(baked?.get(row.id)),
            ...(roles.has(row.id) && { role: roles.get(row.id) }),
        }));
    },
});

const list = characterHandler(listOperation);

export async function listCharacters(
    request: Request,
    campaignId: string,
    actor?: Actor
) {
    if (actor) return list(request, campaignId, undefined, actor);

    return list(request, campaignId);
}
