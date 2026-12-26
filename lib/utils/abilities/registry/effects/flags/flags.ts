import {
    ABILITY_OPTIONS,
    ATTACK_KIND_ALL,
    type FlagDefinition,
    flagSeg,
    forAttackers,
    LINKABLE_FLAGS,
    LINKED_FIELD,
    listParams,
    MELEE_RANGED,
    plain,
    SAVE_ABILITY_OPTIONS,
    SAVE_TAG_OPTIONS,
    SKILL_OR_ALL_OPTIONS,
} from './kit';
import { EXTRA_FLAG_ROWS } from './rows';

import { DEFAULT_AREA_TARGETS } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { SYSTEM_FLAG_ROWS } from '@/lib/utils/abilities/registry/effects/system-flag-rows';
import {
    type FieldMeta,
    tempHpToggle,
} from '@/lib/utils/abilities/registry/fields';
import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import {
    conditionKeysAll,
    conditionKeySegment,
    damageTypeSegment,
} from '@/lib/utils/abilities/registry/labels';
import type { FlagEffect, FlagKey } from '@/lib/utils/abilities/schema';
import {
    CUNNING_ACTION_KEYS,
    SENSE_FLAG_KEYS,
} from '@/lib/utils/abilities/schema/kinds';
import type { SystemFlagKey } from '@/lib/utils/abilities/schema/system-flags';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

const BASE_FLAG_REGISTRY: {
    [K in Exclude<FlagKey, SystemFlagKey>]: FlagDefinition<K>;
} = {
    sense: {
        fields: [
            {
                name: 'sense',
                input: 'select',
                options: SENSE_FLAG_KEYS.map((value) => ({ value })),
            },
            { name: 'range', input: 'number' },
        ],
        defaults: { sense: 'blindsight', range: 30 },
        describe: (e) => [
            flagSeg('sense', {
                sense: seg(`options.sense.${e.sense}`),
                range: e.range,
            }),
        ],
    },
    advantage: {
        fields: [
            { name: 'attackKind', input: 'select', options: ATTACK_KIND_ALL },
            {
                name: 'attackAbility',
                input: 'select',
                optional: true,
                options: ABILITY_OPTIONS,
            },
            { name: 'againstId', input: 'text', optional: true },
            {
                name: 'consumeOn',
                input: 'select',
                optional: true,
                options: [{ value: 'ownAttack' }],
            },
            {
                name: 'until',
                input: 'select',
                optional: true,
                options: [{ value: 'turnEnd' }],
            },
        ],
        defaults: { attackKind: 'all' },
        describe: (e) => [
            flagSeg('advantage', {
                kind: e.attackKind,
                hasAbility: e.attackAbility ? 'yes' : 'no',
                ...(e.attackAbility && {
                    ability: seg(`options.attackAbility.${e.attackAbility}`),
                }),
                consume: e.consumeOn ? 'yes' : 'no',
            }),
        ],
    },
    disadvantage: {
        fields: [
            {
                name: 'attackAbility',
                input: 'select',
                optional: true,
                options: ABILITY_OPTIONS,
            },
            {
                name: 'consumeOn',
                input: 'select',
                optional: true,
                options: [{ value: 'ownAttack' }],
            },
        ],
        defaults: {},
        describe: (e) => [
            flagSeg('disadvantage', {
                hasAbility: e.attackAbility ? 'yes' : 'no',
                ...(e.attackAbility && {
                    ability: seg(`options.attackAbility.${e.attackAbility}`),
                }),
                consume: e.consumeOn ? 'yes' : 'no',
            }),
        ],
    },
    disadvantageForAttackers: forAttackers('disadvantageForAttackers'),
    advantageForAttackers: forAttackers('advantageForAttackers'),
    guaranteedHit: plain('guaranteedHit'),
    scaleFloor: {
        fields: [
            { name: 'scale', input: 'scale' },
            { name: 'value', input: 'number' },
        ],
        defaults: { scale: 'fatigue', value: 0 },
        describe: (e) => [
            flagSeg('scaleFloor', { scale: e.scale, value: e.value }),
        ],
    },
    scaleIgnore: {
        fields: [{ name: 'scale', input: 'scale' }],
        defaults: { scale: 'fatigue' },
        describe: (e) => [flagSeg('scaleIgnore', { scale: e.scale })],
    },
    scaleChance: {
        fields: [
            { name: 'scale', input: 'scale' },
            { name: 'percent', input: 'number' },
        ],
        defaults: { scale: 'fatigue', percent: 10 },
        describe: (e) => [
            flagSeg('scaleChance', { scale: e.scale, percent: e.percent }),
        ],
    },
    healMaximize: plain('healMaximize'),
    noHealing: plain('noHealing'),
    resistance: {
        fields: [
            { name: 'damageType', input: 'text' },
            { name: 'percent', input: 'number' },
            {
                name: 'attackKind',
                input: 'select',
                options: MELEE_RANGED,
                optional: true,
            },
            { name: 'school', input: 'text', optional: true },
        ],
        defaults: { damageType: 'physical', percent: 25 },
        describe: (e) => [
            flagSeg('resistance', {
                mode:
                    e.percent >= 100
                        ? 'immune'
                        : e.percent < 0
                          ? 'vuln'
                          : 'resist',
                type: damageTypeSegment(e.damageType),
                n: Math.abs(e.percent),
                kind: e.attackKind ?? 'none',
                hasSchool: e.school ? 'yes' : 'no',
                ...(e.school && { school: e.school }),
            }),
        ],
    },
    spellAbsorb: {
        fields: [
            { name: 'school', input: 'text' },
            { name: 'percent', input: 'number' },
        ],
        defaults: { percent: 50 },
        describe: (e) => [
            flagSeg('spellAbsorb', { percent: e.percent, school: e.school }),
        ],
    },
    castSpellOnHit: {
        fields: [
            { name: 'spellIds', input: 'spells' },
            { name: 'chance', input: 'number', optional: true },
            {
                name: 'attackKind',
                input: 'select',
                options: MELEE_RANGED,
                optional: true,
            },
        ],
        defaults: { spellIds: [] },
        describe: (e) => [
            flagSeg('castSpellOnHit', {
                count: e.spellIds.length,
                chance: e.chance ?? 100,
            }),
        ],
    },
    spellTargeting: {
        fields: [
            {
                name: 'mode',
                input: 'select',
                options: [{ value: 'area' }, { value: 'all' }],
            },
            { name: 'spellIds', input: 'spells', optional: true },
            { name: 'school', input: 'text', optional: true },
            { name: 'maxTargets', input: 'number', optional: true },
            { name: 'maxLevel', input: 'number', optional: true },
        ],
        defaults: { mode: 'area' },
        describe: (e) => [
            flagSeg('spellTargeting', {
                scope: e.school ? 'school' : e.spellIds ? 'ids' : 'none',
                school: e.school ?? '',
                count: e.spellIds?.length ?? 0,
                mode: e.mode,
                max: e.maxTargets ?? DEFAULT_AREA_TARGETS,
            }),
        ],
    },
    counterAttack: {
        fields: [
            {
                name: 'attackKinds',
                input: 'multiselect',
                options: MELEE_RANGED,
            },
            { name: 'bonusPercent', input: 'number' },
        ],
        defaults: { attackKinds: [AttackType.MELEE], bonusPercent: 15 },
        describe: (e) => [
            flagSeg('counterAttack', {
                ranged: e.attackKinds.includes(AttackType.RANGED)
                    ? 'yes'
                    : 'no',
                percent: e.bonusPercent,
            }),
        ],
    },
    thorns: {
        fields: [
            { name: 'damage', input: 'number' },
            { name: 'damageType', input: 'text' },
            {
                name: 'attackKinds',
                input: 'multiselect',
                options: MELEE_RANGED,
            },
            tempHpToggle('whileTempHp'),
            { name: 'upcastDamage', input: 'number', optional: true },
        ],
        defaults: {
            damage: 5,
            damageType: 'cold',
            attackKinds: [AttackType.MELEE],
        },
        describe: (e) => [
            flagSeg('thorns', {
                damage: e.damage,
                type: damageTypeSegment(e.damageType),
                ranged: e.attackKinds.includes(AttackType.RANGED)
                    ? 'yes'
                    : 'no',
                tempHp: e.whileTempHp ? 'yes' : 'no',
            }),
        ],
    },
    attackHitsAllEnemies: plain('attackHitsAllEnemies'),
    seeEnemyHp: plain('seeEnemyHp'),
    multiTargetFalloff: {
        fields: [{ name: 'percent', input: 'number' }],
        defaults: { percent: 50 },
        describe: (e) => [
            flagSeg('multiTargetFalloff', { percent: e.percent }),
        ],
    },
    chainShot: {
        fields: [
            { name: 'jumps', input: 'number' },
            { name: 'percent', input: 'number' },
        ],
        defaults: { jumps: 2, percent: 50 },
        describe: (e) => [
            flagSeg('chainShot', { jumps: e.jumps, percent: e.percent }),
        ],
    },
    lifesteal: {
        fields: [{ name: 'percent', input: 'number' }],
        defaults: { percent: 50 },
        describe: (e) => [flagSeg('lifesteal', { percent: e.percent })],
    },
    strikeAndReturn: plain('strikeAndReturn'),
    ...EXTRA_FLAG_ROWS,
    extraSummons: {
        fields: [
            { name: 'count', input: 'number' },
            { name: 'spellIds', input: 'spells', optional: true },
        ],
        defaults: { count: 1 },
        describe: (e) => [
            flagSeg('extraSummons', {
                hasIds: e.spellIds ? 'yes' : 'no',
                ids: e.spellIds?.length ?? 0,
                count: e.count,
            }),
        ],
    },
    piercingShot: plain('piercingShot'),
    fireWave: {
        fields: [
            { name: 'percent', input: 'number' },
            { name: 'size', input: 'number' },
        ],
        defaults: { percent: 50, size: 15 },
        describe: (e) => [
            flagSeg('fireWave', { size: e.size, percent: e.percent }),
        ],
    },
    banishSummons: {
        fields: [{ name: 'percent', input: 'number' }],
        defaults: { percent: 50 },
        describe: (e) => [flagSeg('banishSummons', { percent: e.percent })],
    },
    saveDisadvantage: {
        fields: [
            {
                name: 'abilities',
                input: 'multiselect',
                options: SAVE_ABILITY_OPTIONS,
            },
            {
                name: 'vsTags',
                input: 'multiselect',
                optional: true,
                options: SAVE_TAG_OPTIONS,
            },
        ],
        defaults: { abilities: 'all' },
        describe: (e) => [
            flagSeg('saveDisadvantage', {
                ...listParams('abilities', e.abilities),
                hasTags: e.vsTags ? 'yes' : 'no',
                ...(e.vsTags && {
                    tags: {
                        join: ', ',
                        items: e.vsTags.map((k) => seg(`options.vsTags.${k}`)),
                    },
                }),
            }),
        ],
    },
    autoFailSave: {
        fields: [
            {
                name: 'abilities',
                input: 'multiselect',
                options: ABILITY_OPTIONS,
            },
        ],
        defaults: { abilities: ['strength', 'dexterity'] },
        describe: (e) => [
            flagSeg('autoFailSave', listParams('abilities', e.abilities)),
        ],
    },
    checkAdvantage: {
        fields: [
            {
                name: 'skills',
                input: 'multiselect',
                options: SKILL_OR_ALL_OPTIONS,
            },
        ],
        defaults: { skills: 'all' },
        describe: (e) => [
            flagSeg('checkAdvantage', listParams('skills', e.skills)),
        ],
    },
    checkDisadvantage: {
        fields: [
            {
                name: 'skills',
                input: 'multiselect',
                options: SKILL_OR_ALL_OPTIONS,
            },
        ],
        defaults: { skills: 'all' },
        describe: (e) => [
            flagSeg('checkDisadvantage', listParams('skills', e.skills)),
        ],
    },
    autoCritAdjacent: plain('autoCritAdjacent'),
    twoWeaponFighting: plain('twoWeaponFighting'),
    critImmunity: plain('critImmunity'),
    passesWalls: plain('passesWalls'),
    noSpellcasting: {
        fields: [
            {
                name: 'allowOwnUpToLevel',
                input: 'number',
                optional: true,
                labelKey: 'maxLevel',
            },
        ],
        defaults: {},
        describe: () => [flagSeg('noSpellcasting')],
    },
    cunningAction: {
        fields: [
            {
                name: 'actions',
                input: 'multiselect',
                optional: true,
                options: CUNNING_ACTION_KEYS.map((value) => ({ value })),
            },
        ],
        defaults: {},
        describe: (e) => [
            flagSeg(
                'cunningAction',
                e.actions
                    ? listParams('cunningActionKey', e.actions)
                    : { hasList: 'no' }
            ),
        ],
    },
    evasion: plain('evasion'),
    proneDefense: plain('proneDefense'),
    conditionImmunity: {
        fields: [
            {
                name: 'conditions',
                input: 'multiselect',
                get options() {
                    return [
                        { value: 'all' },
                        { value: 'fear' },
                        { value: 'berserk' },
                        { value: 'charm' },
                        ...conditionKeysAll().map((value) => ({ value })),
                    ];
                },
            },
        ],
        defaults: { conditions: 'all' },
        describe: (e) => [
            flagSeg('conditionImmunity', {
                all: e.conditions === 'all' ? 'yes' : 'no',
                list: {
                    join: ', ',
                    items:
                        e.conditions === 'all'
                            ? []
                            : e.conditions.map((c) =>
                                  c === 'fear' ||
                                  c === 'berserk' ||
                                  c === 'charm'
                                      ? seg(`summary.flags.cond.${c}`)
                                      : conditionKeySegment(c)
                              ),
                },
            }),
        ],
    },
};

export const FLAG_REGISTRY = { ...BASE_FLAG_REGISTRY } as {
    [K in FlagKey]: FlagDefinition<K>;
};

export const FLAG_KEYS: FlagKey[] = [];

export const FLAG_OPTIONS: { value: FlagKey }[] = [];

export const FLAG_FIELDS = {} as Record<FlagKey, readonly FieldMeta[]>;

export const FLAG_DEFAULTS = {} as Record<FlagKey, Record<string, unknown>>;

onAbilityInstall(() => {
    Object.assign(FLAG_REGISTRY, SYSTEM_FLAG_ROWS);

    const entries = Object.entries(FLAG_REGISTRY) as [
        FlagKey,
        FlagDefinition<FlagKey>,
    ][];

    FLAG_KEYS.length = 0;
    FLAG_KEYS.push(...entries.map(([k]) => k));
    FLAG_OPTIONS.length = 0;
    FLAG_OPTIONS.push(...FLAG_KEYS.map((value) => ({ value })));

    for (const [k, d] of entries) {
        FLAG_FIELDS[k] = LINKABLE_FLAGS.has(k)
            ? [...d.fields, LINKED_FIELD]
            : d.fields;
        FLAG_DEFAULTS[k] = d.defaults;
    }
});

export function describeFlag(e: FlagEffect): Segment[] {
    const def = FLAG_REGISTRY[e.flag] as FlagDefinition<FlagKey> | undefined;

    return def
        ? def.describe(e)
        : [seg('summary.unknownEffect', { kind: e.flag })];
}
