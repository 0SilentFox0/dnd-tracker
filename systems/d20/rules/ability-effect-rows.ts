import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
import {
    type FieldMeta,
    seg,
    type Segment,
    type SystemEffectRowInput,
    TARGET_FIELD,
} from '@/lib/utils/battle/kit';
import {
    ROLL_MOD_MODES,
    ROLL_MOD_ROLLS,
    type RollModifier,
} from '@/systems/d20/rules/ability-effects';
import { applyD20Grapple } from '@/systems/d20/rules/ability-grapple-effect';

const options = (values: readonly string[]) =>
    values.map((value) => ({ value }));

const whenMode = (mode: RollModifier['mode']) => (v: Record<string, unknown>) =>
    v.mode === mode;

const fields: readonly FieldMeta[] = [
    { name: 'roll', input: 'select', options: options(ROLL_MOD_ROLLS) },
    { name: 'mode', input: 'select', options: options(ROLL_MOD_MODES) },
    {
        name: 'below',
        input: 'number',
        optional: true,
        visibleWhen: whenMode('reroll'),
    },
    {
        name: 'min',
        input: 'number',
        optional: true,
        visibleWhen: whenMode('floor'),
    },
    {
        name: 'maxMiss',
        input: 'number',
        optional: true,
        visibleWhen: whenMode('missToHit'),
    },
    {
        name: 'dice',
        input: 'text',
        optional: true,
        visibleWhen: whenMode('addDice'),
    },
    {
        name: 'checkAbility',
        input: 'select',
        optional: true,
        options: options(ABILITY_KEYS),
        visibleWhen: (v) => v.roll === 'check',
    },
    TARGET_FIELD,
    { name: 'rangeFeet', input: 'number', optional: true },
];

const rollModifier = {
    kind: 'rollModifier',
    row: {
        kind: 'rollModifier',
        static: true,
        passiveLimits: true,
        fields,
        describe: (e: RollModifier): Segment[] => [
            seg(`summary.effects.rollModifier.${e.mode}`, {
                roll: seg(`effects.rollModifier.options.roll.${e.roll}`),
                below: e.below ?? 0,
                min: e.min ?? 0,
                maxMiss: e.maxMiss ?? 0,
                dice: e.dice ?? '',
                hasRange: e.rangeFeet ? 'yes' : 'no',
                rangeFeet: e.rangeFeet ?? 0,
            }),
        ],
        apply: ({ participants }: EffectApplyInput) => ({
            participants,
            messages: [],
        }),
    },
    defaults: { roll: 'damage', mode: 'keepHigher' },
} as const;

const d20Grapple = {
    kind: 'd20Grapple',
    row: {
        kind: 'd20Grapple',
        static: false,
        triggerable: true,
        fields: [TARGET_FIELD],
        describe: (): Segment[] => [seg('summary.effects.d20Grapple')],
        apply: applyD20Grapple,
    },
    defaults: { target: 'eventTarget' },
} as const;

export const D20_EFFECT_ROWS = [
    rollModifier,
    d20Grapple,
] as const satisfies readonly SystemEffectRowInput[];
