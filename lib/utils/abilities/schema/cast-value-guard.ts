export type CastValueLike = number | { cast: string };

export const isCastValue = (v: unknown): v is { cast: string } =>
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).length === 1 &&
    typeof (v as { cast?: unknown }).cast === 'string';

export const castLabel = (v: CastValueLike): string | number =>
    typeof v === 'number' ? v : `{${v.cast}}`;
