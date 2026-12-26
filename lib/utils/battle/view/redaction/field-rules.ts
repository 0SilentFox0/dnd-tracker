/**
 * public: sent as is; hidden: never sent; projected: the raw value is never sent, the redactor writes its own stand-in.
 * Every key of the type needs a rule, so a new field does not compile until someone decides what players see.
 */
export type FieldRule = 'public' | 'hidden' | 'projected';

export type FieldRules<T> = Record<keyof T, FieldRule>;

export type PublicFields = ReadonlySet<string>;

export const publicFields = <T>(rules: FieldRules<T>): PublicFields =>
    new Set(
        Object.entries(rules).flatMap(([key, rule]) =>
            rule === 'public' ? [key] : []
        )
    );

/** Fields a viewer has any view of: a change to them may be told, a hidden one not even by name */
export const shownFields = <T>(rules: FieldRules<T>): PublicFields =>
    new Set(
        Object.entries(rules).flatMap(([key, rule]) =>
            rule === 'hidden' ? [] : [key]
        )
    );

/**
 * Keeps the public fields and swaps a non-public one for its stand-in, if there is one.
 * Returns `value` itself when nothing changed and keeps the key order, so callers can compare cheaply.
 */
export function projectFields<T extends object>(
    value: T,
    fields: PublicFields,
    standIns: Partial<T> = {}
): T {
    const out: Partial<T> = {};

    let same = true;

    for (const key of Object.keys(value) as (keyof T & string)[]) {
        const next = fields.has(key) ? value[key] : standIns[key];

        if (next !== value[key]) same = false;

        if (next !== undefined) out[key] = next;
    }

    return same ? value : (out as T);
}
