import { isStored } from './merge';
import type { PlannedWrite, PlanState } from './types';

import { domainSchemaOf } from '@/lib/server/compendium-import/domain-schemas';
import { issue } from '@/lib/server/compendium-import/types';
import type { JsonRecord } from '@/lib/utils/compendium-import/parse';

/** A nested entry of this file, or one that an earlier file brought */
const partsOf = (ps: PlanState, row: PlannedWrite): JsonRecord[] =>
    [
        ...ps.writes.filter((w) => w.nested),
        ...ps.context.existing.filter((e) => !ps.byKey.has(e.key)),
    ].flatMap(({ localId, key, baseline }) =>
        localId === row.localId && key !== row.key && baseline ? [baseline] : []
    );

function completeRow(
    ps: PlanState,
    row: PlannedWrite,
    stored: JsonRecord | undefined
) {
    const { fields, error } =
        ps.context.complete?.({
            kind: row.kind,
            body: row.body,
            parts: partsOf(ps, row),
            stored,
        }) ?? {};

    Object.assign(row.body, fields);

    if (row.baseline) Object.assign(row.baseline, fields);

    if (error) ps.errors.push(issue(error, row.key, 'error'));
}

/** Nested assembly may have changed parent bodies: validate the final bodies again. */
export function revalidateWrites(ps: PlanState) {
    for (const row of ps.writes.filter((r) => !r.nested)) {
        // A dependency alias may point at a row being created by this very plan; only actual local bindings can turn a derived parent write into an update.
        const previous =
            ps.context.existing.find((e) => e.key === row.key) ??
            Object.values(ps.context.bindings ?? {}).find(
                (e) => e.localId === row.localId && !ps.byKey.has(e.key)
            );

        const stored = previous?.missing ? undefined : previous?.body;

        completeRow(ps, row, stored);

        const validated = domainSchemaOf(row.kind)?.safeParse(row.body);

        if (validated?.success) row.body = validated.data as JsonRecord;

        if (stored)
            row.operation = isStored(stored, row.body) ? 'unchanged' : 'update';

        if (!validated?.success)
            ps.errors.push(
                issue('DOMAIN_SCHEMA', row.key, 'error', {
                    variant: 'combined',
                })
            );
    }
}
