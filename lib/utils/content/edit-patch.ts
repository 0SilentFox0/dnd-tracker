import { changedFields } from '@/lib/utils/common/records/changed-fields';
import {
    jsonEqual,
    stableStringify,
} from '@/lib/utils/common/records/stable-stringify';
import { hashString } from '@/lib/utils/dice-style/surface';

/** Body key: for each field sent, a fingerprint of the stored value the edit was made over */
export const EDIT_BASE_KEY = '_base';

export type EditBase = Record<string, string>;

export type EditPatch<T extends object = object> = Partial<T> & {
    _base: EditBase;
};

/** Fields the server reads together: one of them changed sends all */
export type FieldGroups = readonly (readonly string[])[];

const asJson = (value: unknown): unknown =>
    JSON.parse(JSON.stringify(value ?? null));

export const fieldFingerprint = (value: unknown): string =>
    hashString(stableStringify(asJson(value))).toString(36);

function grouped(changed: Iterable<string>, groups: FieldGroups): Set<string> {
    const keys = new Set(changed);

    let size = -1;

    while (size !== keys.size) {
        size = keys.size;

        for (const group of groups)
            if (group.some((k) => keys.has(k)))
                for (const k of group) keys.add(k);
    }

    return keys;
}

interface EditSource<T> {
    /** the body the form would send untouched */
    before: T;
    /** the body it would send now */
    after: T;
    /** the stored entity the form was seeded from, in the shape the server compares */
    stored: object;
    groups?: FieldGroups;
}

/** The base of the sent fields that `stored` carries: the others have nothing to be compared with */
export const editBaseOf = (stored: object, body: object): EditBase =>
    Object.fromEntries(
        Object.keys(body)
            .filter((k) => k in stored)
            .map((k) => [
                k,
                fieldFingerprint((stored as Record<string, unknown>)[k]),
            ])
    );

export function editPatch<T extends object>({
    before,
    after,
    stored,
    groups = [],
}: EditSource<T>): EditPatch<T> {
    const next = after as Record<string, unknown>;

    const changed = changedFields(before as Record<string, unknown>, next);

    const keys = [...grouped(Object.keys(changed), groups)].filter(
        (k) => k in next && next[k] !== undefined
    );

    const was = stored as Record<string, unknown>;

    return {
        ...(Object.fromEntries(keys.map((k) => [k, next[k]])) as Partial<T>),
        [EDIT_BASE_KEY]: Object.fromEntries(
            keys.map((k) => [k, fieldFingerprint(was[k])])
        ),
    };
}

/** Sent fields that someone else changed since the base, to a value other than the one sent */
export function staleFields(
    base: EditBase,
    body: Record<string, unknown>,
    current: Record<string, unknown>
): EditBase {
    const stale: EditBase = {};

    for (const [key, was] of Object.entries(base)) {
        if (!(key in body)) continue;

        const now = fieldFingerprint(current[key]);

        if (now !== was && !jsonEqual(asJson(current[key]), asJson(body[key])))
            stale[key] = now;
    }

    return stale;
}

/** "Keep mine": the same write over the values stored now */
export const overStored = <P extends EditPatch>(
    patch: P,
    stale: EditBase
): P => ({
    ...patch,
    [EDIT_BASE_KEY]: { ...patch[EDIT_BASE_KEY], ...stale },
});

/** "Keep theirs": the rest of the edit, without the groups those fields belong to */
export function withoutFields<P extends EditPatch>(
    patch: P,
    fields: readonly string[],
    groups: FieldGroups = []
): P {
    const dropped = grouped(fields, groups);

    const keep = ([key]: [string, unknown]) => !dropped.has(key);

    return {
        ...Object.fromEntries(Object.entries(patch).filter(keep)),
        [EDIT_BASE_KEY]: Object.fromEntries(
            Object.entries(patch[EDIT_BASE_KEY]).filter(keep)
        ) as EditBase,
    } as P;
}
