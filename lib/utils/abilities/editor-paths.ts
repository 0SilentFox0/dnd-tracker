const segs = (path: string) => path.split('.').filter(Boolean);

export function getAtPath(obj: unknown, path: string): unknown {
    return segs(path).reduce<unknown>(
        (acc, k) =>
            acc && typeof acc === 'object'
                ? (acc as Record<string, unknown>)[k]
                : undefined,
        obj
    );
}

export function setAtPath<T>(obj: T, path: string, value: unknown): T {
    const [head, ...tail] = segs(path);

    const src = (obj ?? {}) as Record<string, unknown> | unknown[];

    const copy = (Array.isArray(src) ? [...src] : { ...src }) as Record<
        string,
        unknown
    >;

    if (tail.length === 0) {
        if (value === undefined) delete copy[head];
        else copy[head] = value;
    } else {
        const child = setAtPath(copy[head], tail.join('.'), value);

        if (
            value === undefined &&
            child &&
            typeof child === 'object' &&
            !Array.isArray(child) &&
            Object.keys(child).length === 0
        )
            delete copy[head];
        else copy[head] = child;
    }

    return copy as T;
}
