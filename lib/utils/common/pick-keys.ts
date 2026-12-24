/** The listed keys of the object, as they are; a key the object lacks stays `undefined` */
export function pickKeys<T extends object, K extends keyof T>(
    from: T,
    keys: readonly K[]
): Pick<T, K> {
    const out: Partial<Pick<T, K>> = {};

    for (const key of keys) out[key] = from[key];

    return out as Pick<T, K>;
}
