import type { Segment } from '@/lib/utils/abilities/segments';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type SpellKind = SpellEffect['kind'];

export type SpellEffectOf<K extends SpellKind> = Extract<
    SpellEffect,
    { kind: K }
>;

export type DescribeEffect = (e: SpellEffect) => Segment[];

export type SpellDescribers<K extends SpellKind> = {
    [P in K]: (effect: SpellEffectOf<P>, describe: DescribeEffect) => Segment[];
};

export const yn = (v: unknown) => (v ? 'yes' : 'no');

export const list = (
    effects: readonly SpellEffect[],
    describe: DescribeEffect,
    sep = ', '
) => ({ join: sep, items: effects.flatMap(describe) });
