import type { FieldMeta } from '../fields';
import {
    conditionKeysAll,
    conditionKeySegment,
    damageTypeSegment,
} from '../labels';
import {
    ABILITY_OPTIONS,
    type FlagDefinition,
    flagSeg,
    listParams,
    plain,
    SKILL_OPTIONS,
} from './flag-kit';
import { SYSTEM_FLAG_ROWS } from './system-flag-rows';

import { DEFAULT_AREA_TARGETS } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { MONSTER_SENSE_KEYS } from '@/lib/constants/monster';
import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import type { FlagEffect, FlagKey } from '@/lib/utils/abilities/schema';
import {
    CUNNING_ACTION_KEYS,
    SAVE_SOURCE_TAGS,
} from '@/lib/utils/abilities/schema/kinds';
import type { SystemFlagKey } from '@/lib/utils/abilities/schema/system-flags';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

const ATTACK_KIND_ALL = [
    { value: 'all' },
    { value: AttackType.MELEE },
    { value: AttackType.RANGED },
] as const;

const MELEE_RANGED = [
    { value: AttackType.MELEE },
    { value: AttackType.RANGED },
];

const SAVE_TAG_OPTIONS = SAVE_SOURCE_TAGS.map((value) => ({ value }));

const SAVE_ABILITY_OPTIONS = [{ value: 'all' }, ...ABILITY_OPTIONS];

const SKILL_OR_ALL_OPTIONS = [{ value: 'all' }, ...SKILL_OPTIONS];

const forAttackers = (
    key: 'advantageForAttackers' | 'disadvantageForAttackers'
) => ({
    fields: [
        { name: 'vsCreatureTypes', input: 'strings', optional: true },
    ] as readonly FieldMeta[],
    defaults: {} as Record<string, unknown>,
    describe: (e: { vsCreatureTypes?: string[] }) => [
        flagSeg(key, {
            hasTypes: e.vsCreatureTypes ? 'yes' : 'no',
            ...(e.vsCreatureTypes && { types: e.vsCreatureTypes.join(', ') }),
        }),
    ],
});

const BASE_FLAG_REGISTRY: {
    [K in Exclude<FlagKey, SystemFlagKey>]: FlagDefinition<K>;
} = {
    sense: {
        fields: [
            {
                name: 'sense',
                input: 'select',
                options: MONSTER_SENSE_KEYS.map((value) => ({ value })),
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
                name: 'consumeOn',
                input: 'select',
                optional: true,
                options: [{ value: 'ownAttack' }],
            },
        ],
        defaults: {},
        describe: (e) => [
            flagSeg('disadvantage', { consume: e.consumeOn ? 'yes' : 'no' }),
        ],
    },
    disadvantageForAttackers: forAttackers('disadvantageForAttackers'),
    advantageForAttackers: forAttackers('advantageForAttackers'),
    guaranteedHit: plain('guaranteedHit'),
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
            {
                name: 'attackKind',
                input: 'select',
                options: MELEE_RANGED,
                optional: true,
            },
        ],
        defaults: { spellIds: [] },
        describe: (e) => [
            flagSeg('castSpellOnHit', { count: e.spellIds.length }),
        ],
    },
    spellImmunity: {
        fields: [{ name: 'spellIds', input: 'spells', optional: true }],
        defaults: {},
        describe: (e) => [
            flagSeg('spellImmunity', {
                hasIds: e.spellIds ? 'yes' : 'no',
                count: e.spellIds?.length ?? 0,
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
            { name: 'whileTempHp', input: 'toggle', optional: true },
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
    damageReduction: {
        fields: [
            { name: 'amount', input: 'text' },
            { name: 'damageTypes', input: 'strings', optional: true },
            {
                name: 'perTurn',
                input: 'select',
                optional: true,
                options: [{ value: '1' }],
            },
        ],
        defaults: { amount: 3 },
        describe: (e) => [
            flagSeg('damageReduction', {
                amount: e.amount,
                hasTypes: e.damageTypes ? 'yes' : 'no',
                types: e.damageTypes?.join(', ') ?? '',
                perTurn: e.perTurn ? 'yes' : 'no',
            }),
        ],
    },
    damageThreshold: {
        fields: [{ name: 'value', input: 'number' }],
        defaults: { value: 10 },
        describe: (e) => [flagSeg('damageThreshold', { value: e.value })],
    },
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
    saveAdvantage: {
        fields: [
            {
                name: 'abilities',
                input: 'multiselect',
                options: SAVE_ABILITY_OPTIONS,
            },
            { name: 'vsSpells', input: 'toggle', optional: true },
            {
                name: 'vsTags',
                input: 'multiselect',
                optional: true,
                options: SAVE_TAG_OPTIONS,
            },
            { name: 'vsCreatureTypes', input: 'strings', optional: true },
        ],
        defaults: { abilities: 'all' },
        describe: (e) => [
            flagSeg('saveAdvantage', {
                ...listParams('abilities', e.abilities),
                vsSpells: e.vsSpells ? 'yes' : 'no',
                hasTags: e.vsTags ? 'yes' : 'no',
                ...(e.vsTags && {
                    tags: {
                        join: ', ',
                        items: e.vsTags.map((k) => seg(`options.vsTags.${k}`)),
                    },
                }),
                hasTypes: e.vsCreatureTypes ? 'yes' : 'no',
                ...(e.vsCreatureTypes && { types: e.vsCreatureTypes.join(', ') }),
            }),
        ],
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
    noSpellcasting: plain('noSpellcasting'),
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
    ignoreDifficultTerrain: plain('ignoreDifficultTerrain'),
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
        FLAG_FIELDS[k] = d.fields;
        FLAG_DEFAULTS[k] = d.defaults;
    }
});

export function describeFlag(e: FlagEffect): Segment[] {
    const def = FLAG_REGISTRY[e.flag] as FlagDefinition<FlagKey> | undefined;

    return def
        ? def.describe(e as never)
        : [seg('summary.unknownEffect', { kind: e.flag })];
}
