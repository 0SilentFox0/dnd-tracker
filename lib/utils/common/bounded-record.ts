import { z } from 'zod';

export const boundedRecord = <V extends z.ZodType>(
    value: V,
    maxKeys: number,
    key: number | z.ZodString = 64
) =>
    z
        .record(typeof key === 'number' ? z.string().max(key) : key, value)
        .refine((r) => Object.keys(r).length <= maxKeys);
