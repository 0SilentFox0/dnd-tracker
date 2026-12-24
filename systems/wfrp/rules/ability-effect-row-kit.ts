import type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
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

export const apply = ({ participants }: EffectApplyInput) => ({
    participants,
    messages: [],
});

/** Quality refs are edited as a list of keys; a retyped known key keeps its value, condition and minSl. */
export const QUALITY_LIST_CODEC: NonNullable<FieldMeta['listCodec']> = {
    show: (q) => (q as { key: string }).key,
    parse: (token, previous, index) => {
        const keyOf = (q: unknown) => (q as { key: string }).key;

        const same = previous[index];

        return (
            (same && keyOf(same) === token ? same : undefined) ??
            previous.find((q) => keyOf(q) === token) ?? { key: token }
        );
    },
};
