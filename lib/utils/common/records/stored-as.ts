import { jsonEqual } from './stable-stringify';

const trimmedAs = (sent: unknown, stored: unknown): unknown => {
    if (typeof sent === 'string')
        return stored === sent.trim() ? sent.trim() : sent;

    if (Array.isArray(sent))
        return sent.map((item, i) =>
            trimmedAs(item, (stored as unknown[] | undefined)?.[i])
        );

    if (sent && typeof sent === 'object')
        return Object.fromEntries(
            Object.entries(sent).map(([key, value]) => [
                key,
                trimmedAs(
                    value,
                    (stored as Record<string, unknown> | undefined)?.[key]
                ),
            ])
        );

    return sent;
};

/** True when `stored` is what a server keeps of `sent`: the same JSON, up to the strings it trims. */
export const storedAs = (sent: unknown, stored: unknown): boolean =>
    jsonEqual(trimmedAs(sent, stored), stored);
