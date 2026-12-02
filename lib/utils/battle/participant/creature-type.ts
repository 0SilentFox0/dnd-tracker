const norm = (s: string) => s.trim().toLowerCase();

export const creatureTypeIn = (
    types: readonly string[],
    type: string | undefined
): boolean => !!type && types.some((t) => norm(t) === norm(type));
