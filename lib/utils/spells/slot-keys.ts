export type StoredSpellSlots = Record<
    string,
    { max: number; current: number; level?: number }
>;

type SlotTable = Record<string, { level?: number }>;

const numbered = (key: string): boolean => !Number.isNaN(Number(key));

/** A numbered pool is named after its level; any other one says its own */
export const slotLevel = (slots: SlotTable, key: string): number =>
    Number(key) || slots[key]?.level || 0;

const rank = (key: string): number => (numbered(key) ? Number(key) : Infinity);

export const slotRestoreOrder = (slots: Record<string, unknown>): string[] =>
    Object.keys(slots).sort((a, b) => rank(a) - rank(b));

/** Pools beside the numbered ones; `universal` is the single pool of a creature */
export const namedPools = (
    slots: StoredSpellSlots | undefined
): { key: string; level?: number; max: number; current: number }[] =>
    Object.entries(slots ?? {}).flatMap(([key, pool]) =>
        numbered(key) || key === 'universal' ? [] : [{ key, ...pool }]
    );
