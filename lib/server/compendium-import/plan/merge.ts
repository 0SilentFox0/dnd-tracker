import { stableJson } from './identity';
import {
    allHaveIds,
    hasIds,
    overlayRows,
    rowKeys,
    rowsByKey,
} from './row-identity';
import type { ExistingEntry } from './types';

import { type AdaptedEntry, issue } from '@/lib/server/compendium-import/types';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { JsonRecord } from '@/lib/utils/compendium-import/parse';

export function setPath(body: JsonRecord, path: (string | number)[], value: string) {
    let target: unknown = body;

    for (const part of path.slice(0, -1)) target = (target as JsonRecord)[part];

    if (target && path.length)
        (target as JsonRecord)[path[path.length - 1]] = value;
}

const same = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

const isBlank = (value: unknown) =>
    value === undefined ||
    value === null ||
    value === '' ||
    (typeof value === 'object' && Object.keys(value).length === 0);

/** What the source wrote, as it is stored now; rows and keys it never had are left out */
export function managedProjection(local: unknown, baseline: unknown): unknown {
    if (Array.isArray(local) && Array.isArray(baseline)) {
        if (hasIds(baseline)) {
            const known = rowsByKey(baseline);

            return [...rowsByKey(local)]
                .filter(([key]) => known.has(key))
                .map(([key, row]) => managedProjection(row, known.get(key)));
        }

        if (!baseline.length && local.every(isRecord)) return [];

        // Id-less arrays of equal length are compared element-wise so schema defaults added on save do not read as local edits.
        if (local.length === baseline.length)
            return local.map((x, i) => managedProjection(x, baseline[i]));
    }

    if (isRecord(local) && isRecord(baseline))
        return Object.fromEntries(
            Object.keys(baseline).map((k) => [
                k,
                managedProjection(local[k], baseline[k]),
            ])
        );

    return local;
}

/** The rows and keys of `value` that `source` names, each of them whole */
export function sourcePart(value: unknown, source: unknown): unknown {
    if (Array.isArray(value) && Array.isArray(source) && hasIds(source)) {
        const named = rowsByKey(source);

        return [...rowsByKey(value)]
            .filter(([key]) => named.has(key))
            .map(([key, row]) => sourcePart(row, named.get(key)));
    }

    if (isRecord(value) && isRecord(source))
        return Object.fromEntries(
            Object.keys(source).map((k) => [k, sourcePart(value[k], source[k])])
        );

    return value;
}

/** Whether the stored value already says all that `next` does */
export const isStored = (stored: unknown, next: unknown, source = next) =>
    same(sourcePart(stored, source), next);

/** Rows and keys of the DM that `managedProjection` leaves out. The `src` of an image is ours: `keepImageSrc` carries it over */
function hasLocalParts(local: unknown, baseline: unknown): boolean {
    if (Array.isArray(local)) {
        const known = Array.isArray(baseline) ? baseline : [];

        if (hasIds(known)) {
            const keys = rowKeys(local);

            const rows = rowsByKey(known);

            return local.some(
                (row, i) =>
                    !rows.has(keys[i] ?? '') ||
                    hasLocalParts(row, rows.get(keys[i] ?? ''))
            );
        }

        return (
            local.length !== known.length ||
            local.some((row, i) => hasLocalParts(row, known[i]))
        );
    }

    if (!isRecord(local)) return false;

    const known = isRecord(baseline) ? baseline : {};

    return Object.entries(local).some(([key, value]) =>
        known[key] === undefined
            ? !isBlank(value) && !(key === 'src' && 'mediaId' in local)
            : hasLocalParts(value, known[key])
    );
}

export const imageSrcs = (nodes: unknown[]) =>
    new Map(
        nodes.flatMap((n) =>
            isRecord(n) &&
            n.type === 'image' &&
            isRecord(n.attrs) &&
            typeof n.attrs.mediaId === 'string' &&
            typeof n.attrs.src === 'string'
                ? [[n.attrs.mediaId, n.attrs.src] as const]
                : []
        )
    );

export function keepImageSrc(local: unknown[], incoming: unknown[]): unknown[] {
    const srcs = imageSrcs(local);

    if (srcs.size === 0) return incoming;

    return incoming.map((n) => {
        if (
            !isRecord(n) ||
            n.type !== 'image' ||
            !isRecord(n.attrs) ||
            n.attrs.src !== undefined
        )
            return n;

        const src = srcs.get(String(n.attrs.mediaId));

        return src ? { ...n, attrs: { ...n.attrs, src } } : n;
    });
}

function mergeList(
    local: unknown[],
    baseline: unknown[],
    incoming: unknown[],
    onLoss: () => void
): unknown[] {
    if (
        allHaveIds(baseline) &&
        allHaveIds(incoming) &&
        baseline.length + incoming.length > 0
    ) {
        const known = rowsByKey(baseline);

        return overlayRows(local, incoming, (row, next, key) =>
            mergeValue(row, known.get(key), next, onLoss)
        );
    }

    const edited = !same(managedProjection(local, baseline), baseline);

    if (!edited && same(baseline, incoming)) return local;

    if (hasLocalParts(local, baseline) && !same(local, incoming)) onLoss();

    return keepImageSrc(local, incoming);
}

/**
 * The incoming value over the local one. Rows with an id are merged one by one; a list without ids is
 * taken whole, the local one while the source did not change. `onLoss` is called where the result
 * drops or replaces something the DM added and `managedProjection` does not see.
 */
export function mergeValue(
    local: unknown,
    baseline: unknown,
    incoming: unknown,
    onLoss: () => void
): unknown {
    if (Array.isArray(local) && Array.isArray(incoming))
        return mergeList(
            local,
            Array.isArray(baseline) ? baseline : [],
            incoming,
            onLoss
        );

    if (isRecord(local) && isRecord(incoming)) {
        const known = isRecord(baseline) ? baseline : {};

        return {
            ...local,
            ...Object.fromEntries(
                Object.entries(incoming)
                    .filter(([k, v]) => v !== undefined || k in known)
                    .map(([k, v]) => [
                        k,
                        mergeValue(local[k], known[k], v, onLoss),
                    ])
            ),
        };
    }

    if (baseline === undefined && !isBlank(local) && !same(local, incoming))
        onLoss();

    return incoming;
}

/**
 * Writes a nested entry (a subclass, a subrace) into the parent it shares with others; `source` tells
 * which rows are its own. A `fresh` one only adds: what the parent already says is not its to change.
 */
export function mergeNested(
    parent: unknown,
    nested: unknown,
    source: unknown,
    fresh: boolean
): unknown {
    if (
        Array.isArray(parent) &&
        Array.isArray(nested) &&
        Array.isArray(source) &&
        hasIds(source)
    ) {
        const own = rowsByKey(source);

        return overlayRows(parent, nested, (row, next, key) =>
            mergeNested(row, next, own.get(key), fresh)
        );
    }

    if (isRecord(parent) && isRecord(nested) && isRecord(source))
        return {
            ...parent,
            ...Object.fromEntries(
                Object.keys(source).map((k) => [
                    k,
                    mergeNested(parent[k], nested[k], source[k], fresh),
                ])
            ),
        };

    return fresh && !isBlank(parent) ? parent : nested;
}

export function reconcile(
    body: JsonRecord,
    existing: ExistingEntry | undefined,
    entry: AdaptedEntry,
    overwrite: boolean
): JsonRecord {
    if (!existing || existing.missing) return body;

    const result: JsonRecord = {};

    for (const [field, incoming] of Object.entries(body)) {
        const local = existing.body[field];

        const baseline = existing.baseline[field];

        let conflict = !same(managedProjection(local, baseline), baseline);

        const merged = mergeValue(local, baseline, incoming, () => {
            conflict = true;
        });

        if (conflict && !overwrite && !same(local, incoming)) {
            entry.issues.push(
                issue('LOCAL_CONFLICT', `${entry.key}.${field}`, 'warning')
            );
            result[field] = local;
        } else result[field] = merged;
    }

    return result;
}
