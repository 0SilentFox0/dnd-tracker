import { z } from 'zod';

export const CastObjectSchema = z.strictObject({
    cast: z.string().min(1).max(60),
});

export const CastValueSchema = z.union([z.number(), CastObjectSchema]);

export const withCast = <T extends z.ZodType>(base: T) =>
    z.union([base, CastObjectSchema]);

export type CastValue = z.infer<typeof CastValueSchema>;

export { castLabel, isCastValue } from './cast-value-guard';
