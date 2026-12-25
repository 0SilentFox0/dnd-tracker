import { Prisma } from '@prisma/client';

import { readNarrow } from './narrow';
import {
    nullHiddenRefs,
    type Plan,
    planArgs,
    resolveRelations,
} from './relations';
import { baseVisible } from './visible';

import type { CampaignLayer } from '@/lib/db/layer/cache';
import type { LayerConfig } from '@/lib/db/layer/config';
import {
    asLocalShape,
    assertSupported,
    campaignLayer,
    type Ctx,
    expose,
    local,
    localWhere,
    overlayOf,
    type Query,
    type Row,
    splitWhere,
} from '@/lib/db/layer/shared';
import { orderKeys, sortRows } from '@/lib/db/layer/sort';

/** Own rows, hides, overrides and base rows read one after another; the last three come from the cache outside a write. */
async function readOverlaid(
    ctx: Ctx,
    config: LayerConfig,
    { localArgs }: Plan,
    runLocal: Query,
    campaignId: string,
    rest: Row,
    layer: CampaignLayer
): Promise<{ locals: Row[]; bases: Row[] }> {
    const locals: Row[] = (
        await runLocal({
            ...localArgs,
            where: localWhere(config, rest, campaignId),
            take: undefined,
            skip: undefined,
        })
    ).map(expose);

    const overlay = await overlayOf(ctx, config, campaignId, layer);

    const localIds = new Set(locals.map((r) => r.id));

    const bases = (await baseVisible(ctx, config, layer, rest))
        .filter(
            (b) =>
                !overlay.hidden.has(b.id) &&
                !overlay.shadowed.has(b.id) &&
                !localIds.has(b.id)
        )
        .map((b) => asLocalShape(b, campaignId));

    await nullHiddenRefs(ctx, config, bases, campaignId, layer);

    return { locals, bases };
}

/** Layered rows for (model, campaign): local rows win over base rows by id; hidden base ids are dropped. */
export async function layeredFindMany(
    ctx: Ctx,
    config: LayerConfig,
    args: Row,
    runLocal: Query,
    campaignId: string,
    rest: Row,
    layer: CampaignLayer
): Promise<Row[]> {
    const { take, skip, orderBy } = args;

    const plan = planArgs(
        config,
        args,
        orderKeys(orderBy).map(([k]) => k)
    );

    const { locals, bases } =
        (await readNarrow(ctx, config, plan, campaignId, rest, layer)) ??
        (await readOverlaid(
            ctx,
            config,
            plan,
            runLocal,
            campaignId,
            rest,
            layer
        ));

    const fromBase = new Set(bases);

    let merged = sortRows([...locals, ...bases], orderBy);

    if (skip) merged = merged.slice(skip);

    if (take != null) merged = merged.slice(0, take);

    if (plan.foreign.length && merged.some((r) => fromBase.has(r)))
        throw new Error(
            `LAYER_UNSUPPORTED_INCLUDE:${config.model}.${plan.foreign.join(',')}`
        );

    await resolveRelations(ctx, config, merged, plan.rels, campaignId);

    return plan.project(merged);
}

export async function layeredCount(
    ctx: Ctx,
    config: LayerConfig,
    campaignId: string,
    rest: Row,
    layer: CampaignLayer
): Promise<number> {
    const narrow = await readNarrow(
        ctx,
        config,
        planArgs(config, { select: { id: true } }),
        campaignId,
        rest,
        layer
    );

    if (narrow) return narrow.locals.length + narrow.bases.length;

    const locals: Row[] = (
        await local(ctx, config).findMany({
            where: localWhere(config, rest, campaignId),
            select: { id: true, sourceId: true },
        })
    ).map(expose);

    const overlay = await overlayOf(ctx, config, campaignId, layer);

    const localIds = new Set(locals.map((r) => r.id));

    const bases = (await baseVisible(ctx, config, layer, rest)).filter(
        (b) =>
            !overlay.hidden.has(b.id) &&
            !overlay.shadowed.has(b.id) &&
            !localIds.has(b.id)
    );

    return locals.length + bases.length;
}

export const AGGREGATES = ['_count', '_max', '_min', '_sum', '_avg'] as const;

export async function layeredAggregate(
    ctx: Ctx,
    config: LayerConfig,
    args: Row,
    campaignId: string,
    rest: Row,
    layer: CampaignLayer
) {
    const fields = new Set<string>();

    for (const op of AGGREGATES)
        if (args[op] && typeof args[op] === 'object')
            for (const [k, v] of Object.entries(args[op]))
                if (v && k !== '_all') fields.add(k);

    const rows = await layeredFindMany(
        ctx,
        config,
        { select: Object.fromEntries([...fields, 'id'].map((k) => [k, true])) },
        (x) => local(ctx, config).findMany(x),
        campaignId,
        rest,
        layer
    );

    const values = (field: string) =>
        rows.map((r) => r[field]).filter((v) => v != null) as number[];

    const out: Row = {};

    for (const op of AGGREGATES) {
        const spec = args[op];

        if (!spec) continue;

        if (op === '_count' && spec === true) {
            out._count = rows.length;

            continue;
        }

        out[op] = Object.fromEntries(
            Object.entries(spec as Row)
                .filter(([, v]) => v)
                .map(([field]) => {
                    if (op === '_count')
                        return [
                            field,
                            field === '_all'
                                ? rows.length
                                : values(field).length,
                        ];

                    const list = values(field);

                    if (!list.length) return [field, null];

                    if (op === '_max')
                        return [field, list.reduce((a, b) => (b > a ? b : a))];

                    if (op === '_min')
                        return [field, list.reduce((a, b) => (b < a ? b : a))];

                    const sum = list.reduce((a, b) => a + b, 0);

                    return [field, op === '_sum' ? sum : sum / list.length];
                })
        );
    }

    return out;
}

export const notFound = () =>
    new Prisma.PrismaClientKnownRequestError('No record found', {
        code: 'P2025',
        clientVersion: Prisma.prismaVersion.client,
    });

/** By-id reads without a campaign see stored rows only: a base row belongs to a template version and is never addressed without a campaign. */
export async function readWithoutCampaign(operation: string, args: Row, query: Query) {
    if (!operation.endsWith('OrThrow')) return query(args);

    return query(args).catch((e: unknown) => {
        throw (e as { code?: string })?.code === 'P2025' ? notFound() : e;
    });
}

export async function read(
    ctx: Ctx,
    config: LayerConfig,
    operation: string,
    args: Row,
    query: Query
) {
    const { campaignId, rest } = splitWhere(args.where);

    if (!campaignId) return readWithoutCampaign(operation, args, query);

    const layer = await campaignLayer(ctx, campaignId);

    if (!layer) return query(args);

    assertSupported(config, args, rest);

    if (operation === 'count')
        return layeredCount(ctx, config, campaignId, rest, layer);

    if (operation === 'aggregate')
        return layeredAggregate(ctx, config, args, campaignId, rest, layer);

    const many = operation === 'findMany';

    const rows = await layeredFindMany(
        ctx,
        config,
        many ? args : { ...args, take: 1 },
        many ? query : (x) => local(ctx, config).findMany(x),
        campaignId,
        rest,
        layer
    );

    if (many) return rows;

    if (!rows[0] && operation.endsWith('OrThrow')) throw notFound();

    return rows[0] ?? null;
}
