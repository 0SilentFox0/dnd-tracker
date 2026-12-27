import { createHash } from 'node:crypto';

/** Key order and `undefined` are not behaviour */
const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted);

    if (value instanceof Map) return sorted(Object.fromEntries(value));

    if (value instanceof Set) return sorted([...value]);

    if (value instanceof Date || value === null || typeof value !== 'object')
        return value;

    return Object.fromEntries(
        Object.keys(value)
            .sort()
            .map((key) => [
                key,
                sorted((value as Record<string, unknown>)[key]),
            ])
    );
};

export const canon = (value: unknown): string =>
    JSON.stringify(sorted(value)) ?? 'undefined';

export const hash = (value: unknown): string =>
    createHash('sha1').update(canon(value)).digest('hex').slice(0, 16);
