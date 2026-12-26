export const readSpellLists = (raw: unknown): string[] =>
    Array.isArray(raw)
        ? raw.filter(
              (s): s is string => typeof s === 'string' && s.trim() !== ''
          )
        : [];
