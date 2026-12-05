import { z } from 'zod';

export const CastObjectSchema = z.strictObject({
    cast: z.string().min(1).max(60),
});

export const CastValueSchema = z.union([z.number(), CastObjectSchema]);

export const withCast = <T extends z.ZodType>(base: T) =>
    z.union([base, CastObjectSchema]);

export type CastValue = z.infer<typeof CastValueSchema>;

export const isCastValue = (v: unknown): v is { cast: string } =>
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).length === 1 &&
    typeof (v as { cast?: unknown }).cast === 'string';

export const castLabel = (v: CastValue): string | number =>
    typeof v === 'number' ? v : `{${v.cast}}`;
