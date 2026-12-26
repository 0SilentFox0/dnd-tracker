import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { DURATION_FIELD, type FieldMeta, TARGET_FIELD } from '@/lib/utils/abilities/registry/fields';
import { conditionKeysAll } from '@/lib/utils/abilities/registry/labels';
import {
    CONDITION_ENDS_ON,
    isMechanicalConditionKey,
} from '@/lib/utils/abilities/schema/kinds';

export const APPLY_CONDITION_FIELDS: readonly FieldMeta[] = [
    {
        name: 'condition',
        input: 'select',
        get options() {
            return conditionKeysAll().map((value) => ({ value }));
        },
    },
    {
        name: 'levels',
        input: 'number',
        optional: true,
        visibleWhen: (v) => v.condition === 'exhaustion',
    },
    {
        name: 'saveEnds',
        input: 'saveEnds',
        optional: true,
        visibleWhen: (v) =>
            !isMechanicalConditionKey(String(v.condition)),
    },
    {
        name: 'strength',
        input: 'flat',
        optional: true,
        visibleWhen: (v) =>
            !isMechanicalConditionKey(String(v.condition)),
    },
    {
        name: 'percent',
        input: 'number',
        optional: true,
        visibleWhen: (v) => v.condition === 'skip_action',
    },
    { name: 'breakOnDamage', input: 'toggle', optional: true },
    {
        name: 'breakOnDamageFrom',
        input: 'select',
        optional: true,
        options: [{ value: 'sourceSide' }],
        visibleWhen: (v) => v.breakOnDamage === true,
    },
    {
        name: 'escapeDc',
        input: 'escapeDc',
        optional: true,
        visibleWhen: (v) =>
            v.condition === 'grappled' || v.condition === 'restrained',
    },
    {
        name: 'endsOn',
        input: 'multiselect',
        optional: true,
        options: CONDITION_ENDS_ON.map((value) => ({ value })),
    },
    { name: 'breakable.ac', input: 'number', optional: true },
    { name: 'breakable.hp', input: 'number', optional: true },
    { name: 'breakable.vulnerable', input: 'strings', optional: true },
    { name: 'breakable.immune', input: 'strings', optional: true },
    {
        name: 'cureSave',
        input: 'select',
        optional: true,
        options: ABILITY_KEYS.map((value) => ({ value })),
        visibleWhen: (v) => !isMechanicalConditionKey(String(v.condition)),
    },
    {
        name: 'endsMinFeet',
        input: 'number',
        optional: true,
        visibleWhen: (v) => Array.isArray(v.endsOn) && v.endsOn.includes('outOfSight'),
    },
    { name: 'onlyIfAffected', input: 'toggle', optional: true },
    { name: 'linkedToCondition', input: 'toggle', optional: true },
    TARGET_FIELD,
    { ...DURATION_FIELD, optional: false },
];
