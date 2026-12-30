import type { FieldMeta } from './fields';

import { AttackType } from '@/lib/constants/battle';
import { LIGHT_LEVELS } from '@/lib/constants/battle/light';
import { MONSTER_SIZES } from '@/lib/constants/content/monster';
import type { Condition } from '@/lib/utils/abilities/schema';
import { TERRAIN_CONDITION_KINDS } from '@/lib/utils/abilities/schema/kinds';

const WHO: FieldMeta = {
    name: 'who',
    input: 'select',
    options: [
        { value: 'self' },
        { value: 'eventTarget' },
        { value: 'eventActor' },
        { value: 'anyAlly' },
        { value: 'anyEnemy' },
    ],
};

const SIZE_OPTIONS = MONSTER_SIZES.map((value) => ({ value }));

export const CONDITION_REGISTRY: Record<
    Condition['type'],
    { fields: readonly FieldMeta[] }
> = {
    hpBelow: { fields: [WHO, { name: 'percent', input: 'number' }] },
    hpAbove: { fields: [WHO, { name: 'percent', input: 'number' }] },
    hpAtMost: { fields: [WHO, { name: 'amount', input: 'number' }] },
    attackKind: {
        fields: [
            {
                name: 'kind',
                input: 'select',
                options: [
                    { value: AttackType.MELEE },
                    { value: AttackType.RANGED },
                    { value: 'magic' },
                ],
            },
        ],
    },
    targetHasCondition: {
        fields: [
            { name: 'condition', input: 'text' },
            { name: 'bySelf', input: 'toggle', optional: true },
        ],
    },
    targetCreatureType: {
        fields: [
            { name: 'types', input: 'strings' },
            { ...WHO, optional: true },
        ],
    },
    targetRace: { fields: [{ name: 'races', input: 'strings' }] },
    weaponTrait: { fields: [{ name: 'traits', input: 'strings' }] },
    targetSize: {
        fields: [
            WHO,
            {
                name: 'min',
                input: 'select',
                optional: true,
                options: SIZE_OPTIONS,
            },
            {
                name: 'max',
                input: 'select',
                optional: true,
                options: SIZE_OPTIONS,
            },
        ],
    },
    targetHasTag: { fields: [WHO, { name: 'tags', input: 'strings' }] },
    saveResult: {
        fields: [
            {
                name: 'result',
                input: 'select',
                options: [{ value: 'fail' }, { value: 'success' }],
            },
            { name: 'byAtLeast', input: 'number', optional: true },
            {
                name: 'degree',
                input: 'select',
                optional: true,
                numeric: true,
                needsDegrees: true,
                options: ['0', '1', '2', '3'].map((value) => ({ value })),
            },
        ],
    },
    onTerrain: {
        fields: [
            WHO,
            {
                name: 'kind',
                input: 'select',
                options: TERRAIN_CONDITION_KINDS.map((value) => ({ value })),
            },
        ],
    },
    inLight: {
        fields: [
            WHO,
            {
                name: 'level',
                input: 'select',
                options: LIGHT_LEVELS.map((value) => ({ value })),
            },
        ],
    },
    targetDead: { fields: [] },
    actorIsEnemy: { fields: [] },
    actorIsGrantSource: { fields: [] },
    hasMark: {
        fields: [
            WHO,
            { name: 'markId', input: 'text' },
            { name: 'bySelf', input: 'toggle', optional: true },
        ],
    },
    armorWorn: {
        fields: [
            {
                name: 'categories',
                input: 'multiselect',
                options: [
                    { value: 'none' },
                    { value: 'light' },
                    { value: 'medium' },
                    { value: 'heavy' },
                ],
            },
            {
                name: 'shield',
                input: 'select',
                optional: true,
                options: [{ value: 'with' }, { value: 'without' }],
            },
        ],
    },
    attackRollMode: {
        fields: [
            {
                name: 'mode',
                input: 'select',
                options: [
                    { value: 'advantage' },
                    { value: 'disadvantage' },
                    { value: 'normal' },
                ],
            },
        ],
    },
    allyAdjacent: { fields: [] },
    notMoved: { fields: [] },
    withThisItem: { fields: [] },
    critical: { fields: [] },
    scaleAtLeast: {
        fields: [
            WHO,
            { name: 'scale', input: 'scale' },
            { name: 'value', input: 'number' },
        ],
    },
    freeTurn: {
        fields: [{ name: 'unspent', input: 'toggle', optional: true }],
    },
    not: { fields: [{ name: 'condition', input: 'effects' }] },
    all: { fields: [{ name: 'conditions', input: 'effects' }] },
    any: { fields: [{ name: 'conditions', input: 'effects' }] },
};
