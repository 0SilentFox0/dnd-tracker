export type Tree = Record<string, unknown>;

export function isTree(value: unknown): value is Tree {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function deepMerge(base: Tree, override: Tree): Tree {
    const result: Tree = { ...base };

    for (const [key, value] of Object.entries(override)) {
        const current = result[key];

        result[key] =
            isTree(current) && isTree(value) ? deepMerge(current, value) : value;
    }

    return result;
}
