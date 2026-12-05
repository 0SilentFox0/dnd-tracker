import type { FieldMeta } from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';

export type Of<K extends WfrpEffect['kind']> = Extract<WfrpEffect, { kind: K }>;

export const num = (name: string, optional?: boolean): FieldMeta => ({
    name,
    input: 'number',
    ...(optional && { optional }),
});

export const castNum = (name: string, optional?: boolean): FieldMeta => ({
    name,
    input: 'castValue',
    ...(optional && { optional }),
});

export const options = (values: readonly string[]) =>
    values.map((value) => ({ value }));

export const apply = (input: { participants: unknown }) =>
    ({ participants: input.participants, messages: [] }) as never;
