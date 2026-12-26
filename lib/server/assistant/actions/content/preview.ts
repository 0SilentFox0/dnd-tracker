import { Prisma } from '@prisma/client';

import { cascadeRelationsOf } from './dependencies';

import 'server-only';
import { prisma } from '@/lib/db';
import { modelDelegate } from '@/lib/db/model-delegate';
import { moduleContentOperations } from '@/lib/server/content/operations/module-operations';
import { visibleRows } from '@/lib/server/content/visible-rows';
import {
    BUNDLE_TABLES,
    delegateOf,
    tableKey,
} from '@/lib/server/templates/bundle';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import type { Actor } from '@/lib/utils/api/access/actor';

type Row = Record<string, unknown>;

const CHARACTER_SELECT = {
    id: true,
    race: true,
    subrace: true,
    class: true,
    classes: true,
    backgroundId: true,
    backgroundChoices: true,
    knownSpells: true,
    feats: true,
    raceChoices: true,
    backgroundFeatPicks: true,
} as const;

const escapeRegex = (value: string) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const REGEX_CHUNK = 500;

type RowsMentioning = (pattern: string) => Prisma.Sql;

/** Rows whose text mentions one of the ids; the exact match is applied by contentDependencies. */
async function mentioning(
    ids: readonly string[],
    rowsMentioning: RowsMentioning
): Promise<string[]> {
    const found = new Set<string>();

    for (let i = 0; i < ids.length; i += REGEX_CHUNK) {
        const pattern = ids
            .slice(i, i + REGEX_CHUNK)
            .map(escapeRegex)
            .join('|');

        const rows = await prisma.$queryRaw<Array<{ id: string }>>(
            rowsMentioning(pattern)
        );

        for (const row of rows) found.add(row.id);
    }

    return [...found].sort();
}

async function campaignRowIds(
    campaignId: string
): Promise<Record<string, string[]>> {
    return Object.fromEntries(
        await Promise.all(
            BUNDLE_TABLES.map(async (table) => [
                table.key,
                (
                    await delegateOf(prisma, table).findMany({
                        where: { campaignId },
                        select: { id: true },
                    })
                ).map((row) => String(row.id)),
            ])
        )
    );
}

/** Content rows whose id is a key or a string of the value: what a body points to. */
export async function loadNamedRows(
    campaignId: string,
    value: unknown
): Promise<Record<string, Row[]>> {
    const named = collectKeysAndStrings(value);

    const idsByTable = await campaignRowIds(campaignId);

    const tables: Record<string, Row[]> = {};

    for (const table of BUNDLE_TABLES) {
        const ids = idsByTable[table.key].filter((id) => named.has(id));

        if (ids.length)
            tables[table.key] = await delegateOf(prisma, table).findMany({
                where: { campaignId, id: { in: ids } },
                orderBy: { id: 'asc' },
            });
    }

    return tables;
}

/** Rows of the campaign and of its heroes that mention one of the ids; `wholeTable` is read without the filter. */
export async function rowsMentioning(
    campaignId: string,
    ids: readonly string[],
    wholeTable?: string
) {
    const tables: Record<string, Row[]> = {};

    for (const table of BUNDLE_TABLES) {
        const delegate = modelDelegate(prisma, table.delegate);

        if (table.key === wholeTable) {
            tables[table.key] = await delegate.findMany({
                where: { campaignId },
                orderBy: { id: 'asc' },
            });
            continue;
        }

        const found = await mentioning(ids, (pattern) =>
            visibleRows(table.model, campaignId, {
                where: Prisma.sql`t::text ~ ${pattern}`,
            })
        );

        tables[table.key] = found.length
            ? await delegate.findMany({
                  where: { id: { in: found }, campaignId },
                  orderBy: { id: 'asc' },
              })
            : [];
    }

    const characterIds = await mentioning(
        ids,
        (pattern) =>
            Prisma.sql`SELECT t.id FROM characters t WHERE t."campaignId" = ${campaignId} AND t::text ~ ${pattern}`
    );

    const ofHeroes =
        (table: string): RowsMentioning =>
        (pattern) =>
            Prisma.sql`SELECT t.id FROM ${Prisma.raw(table)} t JOIN characters c ON c.id = t."characterId" WHERE c."campaignId" = ${campaignId} AND t::text ~ ${pattern}`;

    const inventoryIds = await mentioning(
        ids,
        ofHeroes('character_inventories')
    );

    const skillIds = await mentioning(ids, ofHeroes('character_skills'));

    return {
        tables,
        characters: characterIds.length
            ? await prisma.character.findMany({
                  where: { id: { in: characterIds }, campaignId },
                  orderBy: { id: 'asc' },
                  select: CHARACTER_SELECT,
              })
            : [],
        inventory: inventoryIds.length
            ? await prisma.characterInventory.findMany({
                  where: { id: { in: inventoryIds } },
                  orderBy: { id: 'asc' },
              })
            : [],
        skills: skillIds.length
            ? await prisma.characterSkills.findMany({
                  where: { id: { in: skillIds } },
                  orderBy: { id: 'asc' },
              })
            : [],
    };
}

/** Only the rows a content preview can show: rows mentioning the target/incoming ids and FK-referencing rows. No id and no body = the whole kind goes. */
export async function contentPreviewState(
    actor: Actor,
    kind: string,
    id: string | undefined,
    body: unknown
) {
    const { campaignId } = actor;

    const idsByTable = await campaignRowIds(campaignId);

    const incoming = collectKeysAndStrings(body);

    const wholeKind = !id && !body;

    const ids = new Set<string>(
        id ? [id] : wholeKind ? idsByTable[tableKey(kind)] : []
    );

    for (const list of Object.values(idsByTable))
        for (const rowId of list) if (incoming.has(rowId)) ids.add(rowId);

    return rowsMentioning(
        campaignId,
        [...ids],
        wholeKind ? tableKey(kind) : undefined
    );
}

/** Rows that FK-reference the given ids of `kind`, grouped by bundle table, for delete previews. */
async function referencing(
    campaignId: string,
    kind: string,
    ids: readonly string[]
): Promise<Record<string, Row[]>> {
    const model = BUNDLE_TABLES.find(
        (table) => table.key === tableKey(kind)
    )?.model;

    const tables: Record<string, Row[]> = {};

    if (!model || !ids.length) return tables;

    for (const relation of cascadeRelationsOf(model)) {
        const table = BUNDLE_TABLES.find(
            (entry) => entry.key === relation.table
        )!;

        const rows = await modelDelegate(prisma, table.delegate).findMany({
            where: { campaignId, [relation.column]: { in: [...ids] } },
            orderBy: { id: 'asc' },
        });

        tables[relation.table] = [
            ...new Map(
                [...(tables[relation.table] ?? []), ...rows].map((row) => [
                    String(row.id),
                    row,
                ])
            ).values(),
        ];
    }

    return tables;
}

/** Targeted rows for operationPreview; null when the operation has no projection. */
export async function contentOperationState(
    actor: Actor,
    operation: string,
    input: Row
): Promise<{ tables?: Record<string, Row[]>; campaign?: unknown } | null> {
    const campaignId = actor.campaignId;

    const body = (input.body ?? {}) as Row;

    const find = (delegate: string, where: Row, select?: Row) =>
        modelDelegate(prisma, delegate).findMany({
            where: { campaignId, ...where },
            orderBy: { id: 'asc' },
            ...(select && { select }),
        });

    switch (operation) {
        case 'spells.remove-from-group':
            return {
                tables: { spells: await find('spell', { id: input.spellId }) },
            };
        case 'spell-groups.remove-all-spells':
            return {
                tables: {
                    spellGroups: await find('spellGroup', {
                        id: input.groupId,
                    }),
                    spells: await find('spell', { groupId: input.groupId }),
                },
            };
        case 'spells.delete-by-level': {
            const spells = await find('spell', { level: body.level });

            return {
                tables: {
                    spells,
                    ...(await referencing(
                        campaignId,
                        'spells',
                        spells.map((row) => String(row.id))
                    )),
                },
            };
        }
        case 'tracks.reorder':
            return {
                tables: {
                    tracks: await find(
                        'campaignTrack',
                        {},
                        { id: true, title: true, sortOrder: true }
                    ),
                },
            };
        case 'rules.update':
            return {
                campaign: await prisma.campaign.findUnique({
                    where: { id: campaignId },
                    select: { rules: true },
                }),
            };
        default:
            return (
                moduleContentOperations()[operation]?.assistant?.state?.(
                    actor,
                    input,
                    find
                ) ?? null
            );
    }
}
