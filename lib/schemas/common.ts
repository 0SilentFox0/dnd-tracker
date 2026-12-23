import { z } from 'zod';

export const SystemDataSchema = z.record(z.string(), z.unknown());

export const boundedRecord = <V extends z.ZodType>(
    value: V,
    maxKeys: number,
    key: number | z.ZodString = 64
) =>
    z
        .record(typeof key === 'number' ? z.string().max(key) : key, value)
        .refine((r) => Object.keys(r).length <= maxKeys);

export const hexColorSchema = (message = 'validation.hexColor') =>
    z.string().regex(/^#[0-9a-f]{6}$/i, message);

export const urlField = (max?: number, message?: string) => {
    const url = z.string().url(message);

    return max === undefined ? url : url.max(max);
};
