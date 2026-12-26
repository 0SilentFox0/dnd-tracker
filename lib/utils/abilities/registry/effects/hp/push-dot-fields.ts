import { DURATION_FIELD, type FieldMeta, TARGET_FIELD } from '@/lib/utils/abilities/registry/fields';
import { DOT_TICKS } from '@/lib/utils/abilities/schema/kinds';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';

export const PUSH_FIELDS: FieldMeta[] = [
    { name: 'feet', input: 'number' },
    { name: 'from', input: 'select', options: [{ value: 'caster' }] },
    {
        name: 'mode',
        input: 'select',
        optional: true,
        options: [
            { value: 'away' },
            { value: 'toward' },
            { value: 'toCell' },
        ],
    },
    { name: 'teleport', input: 'toggle', optional: true },
    {
        name: 'landNear',
        input: 'toggle',
        optional: true,
        visibleWhen: (v) => v.teleport === true,
    },
    TARGET_FIELD,
];

export const DOT_FIELDS: FieldMeta[] = [
    { name: 'damagePerRound', input: 'amount' },
    { name: 'damageType', input: 'text' },
    { name: 'linkedToCondition', input: 'toggle', optional: true },
    {
        name: 'tick',
        input: 'select',
        optional: true,
        options: DOT_TICKS.map((value) => ({ value })),
    },
    {
        name: 'endCheck.skill',
        input: 'select',
        optional: true,
        options: SKILL_KEYS.map((value) => ({ value })),
    },
    { name: 'endCheck.dc', input: 'number', optional: true },
    TARGET_FIELD,
    { ...DURATION_FIELD, optional: false },
];
