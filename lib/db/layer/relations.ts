import type { CampaignLayer } from '@/lib/db/layer/cache';
import {
    type LayerConfig,
    layeredModels,
    otherRelationKeys,
    type Relation,
} from '@/lib/db/layer/config';
import { type Ctx, overlayOf, type Row } from '@/lib/db/layer/shared';

export interface Plan {
    rels: Record<string, Row>;
    foreign: string[];
    localArgs: Row;
    project: (rows: Row[]) => Row[];
}

/** Splits an `include`/`select` into what the local query can answer and the layered relations resolved afterwards. */
export function planArgs(
    config: LayerConfig,
    args: Row,
    extraSelect: string[] = []
): Plan {
    const rels: Record<string, Row> = {};

    const foreign: string[] = [];

    const others = otherRelationKeys(config.model);

    for (const source of [args.include, args.select] as Array<
        Row | undefined
    >) {
        for (const [key, value] of Object.entries(source ?? {})) {
            if (!value) continue;

            if (config.relations[key]) rels[key] = value === true ? {} : value;
            else if (others.has(key)) foreign.push(key);
        }
    }

    const strip = (obj: Row | undefined) =>
        obj &&
        Object.fromEntries(
            Object.entries(obj).filter(([k]) => !config.relations[k])
        );

    const include = strip(args.include);

    const foreignKeys = Object.keys(rels)
        .filter((k) => config.relations[k].kind === 'one')
        .map((k) => config.relations[k].fk);

    const forced = Object.fromEntries(
        [...extraSelect, 'id', 'sourceId', ...foreignKeys].map((k) => [k, true])
    );

    const select = args.select
        ? { ...strip(args.select), ...forced }
        : undefined;

    const localArgs = {
        ...args,
        include: include && Object.keys(include).length ? include : undefined,
        select,
    };

    const project = (rows: Row[]) =>
        args.select
            ? rows.map((r) =>
                  Object.fromEntries(
                      Object.entries(args.select as Row)
                          .filter(([, v]) => v)
                          .map(([k]) => [k, r[k]])
                  )
              )
            : rows;

    return { rels, foreign, localArgs, project };
}

export const targetArgs = (
    relArgs: Row,
    extra: string[]
): { args: Row; drop: string[] } => {
    if (!relArgs.select) return { args: relArgs, drop: [] };

    const drop = extra.filter((k) => !relArgs.select[k]);

    return {
        args: {
            ...relArgs,
            select: {
                ...relArgs.select,
                ...Object.fromEntries(extra.map((k) => [k, true])),
            },
        },
        drop,
    };
};

export async function resolveRelation(
    ctx: Ctx,
    rows: Row[],
    rel: Relation,
    key: string,
    relArgs: Row,
    campaignId: string
) {
    const target = layeredModels()[rel.target];

    if (rel.kind === 'one') {
        const ids = [
            ...new Set(rows.map((r) => r[rel.fk]).filter(Boolean)),
        ] as string[];

        const { args, drop } = targetArgs(relArgs, ['id']);

        const found: Row[] = ids.length
            ? await ctx.ext[target.local].findMany({
                  ...args,
                  where: { ...args.where, campaignId, id: { in: ids } },
              })
            : [];

        const byId = new Map(found.map((t) => [t.id, t]));

        for (const r of rows) {
            const hit = r[rel.fk] ? byId.get(r[rel.fk]) : undefined;

            r[key] = hit
                ? Object.fromEntries(
                      Object.entries(hit).filter(([k]) => !drop.includes(k))
                  )
                : null;
        }

        return;
    }

    const ids = rows.map((r) => r.id as string);

    const { take, skip, ...rest } = relArgs;

    const { args, drop } = targetArgs(rest, [rel.fk]);

    const found: Row[] = ids.length
        ? await ctx.ext[target.local].findMany({
              ...args,
              where: { ...args.where, campaignId, [rel.fk]: { in: ids } },
          })
        : [];

    const groups = new Map<string, Row[]>();

    for (const t of found)
        groups.set(t[rel.fk], [
            ...(groups.get(t[rel.fk]) ?? []),
            Object.fromEntries(
                Object.entries(t).filter(([k]) => !drop.includes(k))
            ),
        ]);

    for (const r of rows) {
        const list = groups.get(r.id) ?? [];

        r[key] =
            skip || take != null
                ? list.slice(
                      skip ?? 0,
                      take != null ? (skip ?? 0) + take : undefined
                  )
                : list;
    }
}

export async function resolveRelations(
    ctx: Ctx,
    config: LayerConfig,
    rows: Row[],
    rels: Record<string, Row>,
    campaignId: string
) {
    for (const [key, relArgs] of Object.entries(rels))
        await resolveRelation(
            ctx,
            rows,
            config.relations[key],
            key,
            relArgs,
            campaignId
        );
}

/** A base row cannot be edited, so scalar references to a row the DM hid read as null (the former ON DELETE SET NULL). */
export async function nullHiddenRefs(
    ctx: Ctx,
    config: LayerConfig,
    rows: Row[],
    campaignId: string,
    layer: CampaignLayer
) {
    if (!rows.length) return;

    const hiddenOf = new Map<string, Set<string>>();

    for (const { target, fk, kind } of Object.values(config.relations)) {
        if (kind !== 'one') continue;

        if (!hiddenOf.has(target))
            hiddenOf.set(
                target,
                (
                    await overlayOf(
                        ctx,
                        layeredModels()[target],
                        campaignId,
                        layer
                    )
                ).hidden
            );

        const hidden = hiddenOf.get(target)!;

        if (hidden.size)
            for (const r of rows) if (hidden.has(r[fk])) r[fk] = null;
    }
}
