/** Stable keys for lists without ids: the content, numbered only when it repeats. */
export function withKeys<T>(list: readonly T[], keyOf: (item: T) => string) {
    const seen = new Map<string, number>();

    return list.map((item) => {
        const base = keyOf(item);

        const n = seen.get(base) ?? 0;

        seen.set(base, n + 1);

        return { item, key: n ? `${base}#${n}` : base };
    });
}
