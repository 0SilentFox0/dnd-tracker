/** `compute` that keeps its last answer, a shared one: it is given again while the arguments are the same values. */
export function memoLast<A extends readonly unknown[], T>(compute: (...args: A) => T): (...args: A) => T {
    let last: { args: A; value: T } | null = null;

    return (...args) => {
        if (!last?.args.every((value, i) => Object.is(value, args[i]))) last = { args, value: compute(...args) };

        return last.value;
    };
}

/** The same for one object of which only `keys` are read, so that a copy with the same values there gets the kept answer. */
export function memoOn<S, K extends keyof S, T>(keys: readonly K[], compute: (source: Pick<S, K>) => T): (source: Pick<S, K>) => T {
    let last: { source: Pick<S, K>; value: T } | null = null;

    return (source) => {
        const kept = last;

        if (kept && keys.every((key) => Object.is(kept.source[key], source[key]))) return kept.value;

        const value = compute(source);

        last = { source, value };

        return value;
    };
}
