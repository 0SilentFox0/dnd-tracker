import {
    DETACH_KIND_BY_TABLE,
    detachRefs,
} from '@/lib/server/content/detach-refs';
import { ContentError } from '@/lib/server/content/errors';
import { systemTemplateHooks } from '@/lib/server/systems/registry';
import {
    BUNDLE_TABLES,
    type BundleTableDef,
    delegateOf,
    pick,
} from '@/lib/server/templates/bundle';
import { remapIds } from '@/lib/server/templates/import/remap-ids';
import { type SyncDb } from '@/lib/server/templates/sync/context';
import { indexOf } from '@/lib/server/templates/sync/index';
import { assertSrdNameReferences } from '@/lib/server/templates/sync/name-references';
import { createRefChecker } from '@/lib/server/templates/sync/ref-checker';
import { keyOf } from '@/lib/server/templates/sync/selection';
import {
    type SyncContext,
    type SyncItem,
} from '@/lib/server/templates/sync/types';

export function needsBlockedDependency(
    item: SyncItem,
    all: Map<string, SyncItem>
) {
    const seen = new Set<string>();

    const queue = [item];

    while (queue.length > 0) {
        for (const req of queue.pop()!.requires) {
            const k = keyOf(req);

            const dep = all.get(k);

            if (
                seen.has(k) ||
                !dep ||
                (dep.status !== 'new' && dep.status !== 'deletedLocally')
            )
                continue;

            if (dep.ignored || dep.status === 'deletedLocally') return true;

            seen.add(k);
            queue.push(dep);
        }
    }

    return false;
}

export function cleanRow(
    t: BundleTableDef,
    src: Record<string, unknown>,
    item: SyncItem,
    map: Map<string, string>,
    warnings: string[]
) {
    const clean = pick(src, t.columns);

    for (const col of Object.keys(t.fks)) {
        const ref = clean[col];

        if (typeof ref === 'string' && !map.has(ref)) {
            const refused = systemTemplateHooks('missingRef')[t.key];

            if (refused) throw new ContentError(refused, 422);

            warnings.push(`${t.key} ${item.name}: ${col} → null`);
            clean[col] = null;
        }
    }

    const data = remapIds(clean, map);

    delete data.id;

    return data;
}

export async function deleteRemoved(
    db: SyncDb,
    ctx: SyncContext,
    selected: Map<string, SyncItem>,
    warnings: string[]
): Promise<Set<string>> {
    const blocked = new Set<string>();

    const refs = createRefChecker(db, ctx.campaignId);

    const deleteError = systemTemplateHooks('deleteError');

    for (const t of [...BUNDLE_TABLES].reverse()) {
        for (const i of selected.values()) {
            if (
                i.scope !== t.key ||
                i.status !== 'deletedInSource' ||
                !i.localId
            )
                continue;

            const refused = await deleteError[t.key]?.(db, {
                campaignId: ctx.campaignId,
                id: i.localId,
            });

            if (refused) throw new ContentError(refused, 409);

            const blockedWarning = await refs.blockedBy(
                t.key,
                [i.localId],
                i.name
            );

            if (blockedWarning) {
                warnings.push(blockedWarning);
                blocked.add(i.localId);

                continue;
            }

            const kind = DETACH_KIND_BY_TABLE[t.key];

            if (kind) await detachRefs(db, ctx.campaignId, kind, [i.localId]);

            await delegateOf(db, t).deleteMany({
                where: { id: i.localId, campaignId: ctx.campaignId },
            });

            await refs.deleted(t.key);
        }
    }

    return blocked;
}

type TableRow = { table: string; row: Record<string, unknown> };

/** 409 = the stored row already points there and the change is around it; 422 = the source itself is broken */
function assertRowRefs(ctx: SyncContext, resulting: readonly TableRow[]) {
    const rowsOf = (table: string) =>
        resulting.filter((r) => r.table === table).map((r) => r.row);

    const library = {
        feats: rowsOf('feats').map(({ id, type }) => ({ id, type })),
        spells: new Set(rowsOf('spells').map((row) => row.id)),
    };

    for (const [key, rowError] of Object.entries(
        systemTemplateHooks('rowError')
    )) {
        const refColumns = Object.keys(
            BUNDLE_TABLES.find((t) => t.key === key)?.fks ?? {}
        );

        for (const row of rowsOf(key)) {
            const error = rowError(row, library);

            if (!error) continue;

            const existed = ctx.target.rows.some(
                (r) =>
                    r.table === key &&
                    r.row.id === row.id &&
                    refColumns.every((c) => r.row[c] === row[c])
            );

            throw new ContentError(error, existed ? 409 : 422);
        }
    }
}

export async function assertResultingGraph(
    db: SyncDb,
    ctx: SyncContext,
    index: ReturnType<typeof indexOf>,
    selected: Map<string, SyncItem>,
    map: Map<string, string>
) {
    // Validate the resulting graph before any writes, including refs to unchanged local rows.
    const effective = new Map(
        ctx.target.rows.map((r) => [
            r.row.id,
            { table: r.table, row: r.row as Record<string, unknown> },
        ])
    );

    for (const item of selected.values()) {
        if (item.status === 'deletedInSource' && item.localId)
            effective.delete(item.localId);
        else {
            const src = index.sourceIndex.get(item.key);

            const table = src && BUNDLE_TABLES.find((t) => t.key === src.table);

            if (src && table)
                effective.set(item.localId ?? map.get(item.key)!, {
                    table: src.table,
                    row: {
                        ...cleanRow(table, src.row, item, map, []),
                        id: item.localId ?? map.get(item.key)!,
                    },
                });
        }
    }

    const resulting = [...effective.values()];

    // Templates without classes have no providers for spell-list names.
    if (ctx.templateOverlay && ctx.sourceBundle.classes.length > 0) {
        const selectedLocalIds = new Set(
            [...selected.values()]
                .map((item) => item.localId ?? map.get(item.key))
                .filter((id): id is string => !!id)
        );

        assertSrdNameReferences(ctx.target.rows, resulting, selectedLocalIds, {
            rows: [...index.sourceIndex.values()],
            sourceToLocal: map,
        });
    }

    assertRowRefs(ctx, resulting);

    const checks = new Set(
        [...selected.values()].flatMap(
            (i) => systemTemplateHooks('resultError')[i.scope] ?? []
        )
    );

    for (const check of checks) {
        const refused = await check(db, {
            campaignId: ctx.campaignId,
            before: (id) => index.localById.get(id),
            after: (id) => effective.get(id),
        });

        if (refused) throw new ContentError(refused, 409);
    }
}
