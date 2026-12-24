import { GRANT_DESCRIBERS } from './describe-spell-grants';
import {
    type DescribeEffect,
    list,
    type SpellDescribers,
    type SpellEffectOf,
    yn,
} from './describe-spell-kit';
import { MAP_DESCRIBERS } from './describe-spell-map';

import { durationSeg, seg, type Segment } from '@/lib/utils/abilities/segments';

const OWN_DESCRIBERS: SpellDescribers<
    | 'inputDice'
    | 'phantom'
    | 'interruptCast'
    | 'sheetEffect'
    | 'askDm'
    | 'suppressConditions'
    | 'chooseOne'
> = {
    inputDice: (effect) => [
        seg('summary.spellOnly.inputDice', {
            max: effect.max,
            label: effect.label,
        }),
    ],

    phantom: () => [seg('summary.spellOnly.phantom')],

    interruptCast: () => [seg('summary.spellOnly.interruptCast')],

    sheetEffect: (effect) => [
        seg('summary.spellOnly.sheetEffect', {
            amount:
                typeof effect.duration.amount === 'number'
                    ? effect.duration.amount
                    : effect.duration.amount.formula,
            unit: effect.duration.unit,
            rest: effect.restBenefit ? 'yes' : 'no',
            heal: effect.heal ?? 'none',
        }),
    ],

    askDm: () => [seg('summary.spellOnly.askDm')],

    suppressConditions: (effect) => [
        seg('summary.spellOnly.suppressConditions', {
            conditions: effect.conditions.join(', '),
            rounds: durationSeg(effect.rounds),
            immune: yn(effect.immune),
        }),
    ],

    chooseOne: (effect, describe) => [
        seg('summary.spellOnly.chooseOne', {
            options: list(effect.options, describe, ' / '),
        }),
    ],
};

const DESCRIBERS = {
    ...GRANT_DESCRIBERS,
    ...MAP_DESCRIBERS,
    ...OWN_DESCRIBERS,
};

type SpellOnly = SpellEffectOf<keyof typeof DESCRIBERS>;

const SPELL_ONLY_KINDS: ReadonlySet<string> = new Set(Object.keys(DESCRIBERS));

export const isSpellOnlyEffect = (e: { kind: string }): e is SpellOnly =>
    SPELL_ONLY_KINDS.has(e.kind);

export function describeSpellOnly(
    effect: SpellOnly,
    describe: DescribeEffect
): Segment[] {
    const row = DESCRIBERS[effect.kind] as (
        e: SpellOnly,
        d: DescribeEffect
    ) => Segment[];

    return row(effect, describe);
}
