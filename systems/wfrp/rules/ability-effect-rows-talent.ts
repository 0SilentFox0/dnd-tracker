import { WFRP_SITUATIONS } from './percentile/test-groups';
import {
    apply,
    castNum,
    num,
    type Of,
    options,
} from './ability-effect-row-kit';
import {
    ATTACK_MOD_KEYS,
    SESSION_POWERS,
    SPELL_XP_KINDS,
} from './ability-effects-talent';

import { castLabel, seg, type Segment } from '@/lib/utils/battle/kit';

export const testMod = {
    kind: 'wfrpTestMod',
    row: {
        kind: 'wfrpTestMod',
        static: true,
        fields: [
            { name: 'test', input: 'text' },
            castNum('sl', true),
            {
                name: 'advantage',
                input: 'select',
                optional: true,
                options: options(['advantage', 'disadvantage']),
            },
            num('difficultyStep', true),
            {
                name: 'target',
                input: 'select',
                optional: true,
                options: options(['self', 'allAllies', 'allEnemies']),
            },
            castNum('rangeFt', true),
            { name: 'unitsSl', input: 'toggle', optional: true },
            { name: 'exceptSpec', input: 'strings', optional: true },
            { name: 'vsMark', input: 'text', optional: true },
            {
                name: 'when',
                input: 'select',
                optional: true,
                options: options(WFRP_SITUATIONS),
                optionsKeyPrefix: 'summary.effects.wfrpSituations',
            },
        ],
        describe: (e: Of<'wfrpTestMod'>): Segment[] => [
            seg('summary.effects.wfrpTestMod', {
                test: e.test,
                hasSl: e.sl ? 'yes' : 'no',
                sl: e.sl === undefined ? 0 : castLabel(e.sl),
                mode: e.advantage ?? 'none',
                hasStep: e.difficultyStep ? 'yes' : 'no',
                step: e.difficultyStep ?? 0,
                who: e.target ?? 'self',
                hasRange: e.rangeFt ? 'yes' : 'no',
                range: e.rangeFt === undefined ? 0 : castLabel(e.rangeFt),
                unitsSl: e.unitsSl ? 'yes' : 'no',
                hasExcept: e.exceptSpec ? 'yes' : 'no',
                except: (e.exceptSpec ?? []).join(', '),
                hasMark: e.vsMark ? 'yes' : 'no',
                mark: e.vsMark ?? '',
                hasWhen: e.when ? 'yes' : 'no',
                when: e.when
                    ? seg(`summary.effects.wfrpSituations.${e.when}`)
                    : '',
            }),
        ],
        apply,
    },
    defaults: { test: 'cool', sl: 1 },
} as const;

export const conditionGuard = {
    kind: 'wfrpConditionGuard',
    row: {
        kind: 'wfrpConditionGuard',
        static: true,
        pickable: false,
        fields: [
            { name: 'condition', input: 'text' },
            num('reduce', true),
            {
                name: 'per',
                input: 'select',
                optional: true,
                options: options(['encounter', 'always']),
            },
            { name: 'testSkill', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpConditionGuard'>): Segment[] => [
            seg('summary.effects.wfrpConditionGuard', {
                condition: e.condition,
                hasReduce: e.reduce ? 'yes' : 'no',
                reduce: e.reduce ?? 0,
                per: e.per ?? 'always',
                hasTest: e.testSkill ? 'yes' : 'no',
                skill: e.testSkill ?? '',
            }),
        ],
        apply,
    },
    defaults: { condition: 'stunned', reduce: 1, per: 'encounter' },
} as const;

export const attackModFloor = {
    kind: 'wfrpAttackModFloor',
    row: {
        kind: 'wfrpAttackModFloor',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'attack',
                input: 'select',
                options: options(['melee', 'ranged']),
            },
            { name: 'keys', input: 'strings' },
            num('floor'),
            {
                name: 'when',
                input: 'select',
                optional: true,
                options: options(['advantage', 'aimed']),
            },
        ],
        describe: (e: Of<'wfrpAttackModFloor'>): Segment[] => [
            seg('summary.effects.wfrpAttackModFloor', {
                attack: e.attack,
                keys: e.keys.join(', '),
                floor: e.floor,
                when: e.when ?? 'always',
            }),
        ],
        apply,
    },
    defaults: { attack: 'ranged', keys: [ATTACK_MOD_KEYS[1]], floor: 0 },
} as const;

export const weaponFlaw = {
    kind: 'wfrpWeaponFlaw',
    row: {
        kind: 'wfrpWeaponFlaw',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'flaw',
                input: 'select',
                options: options(['dangerous', 'reload']),
            },
            { name: 'ignore', input: 'toggle', optional: true },
            num('by', true),
            { name: 'groups', input: 'strings', optional: true },
        ],
        describe: (e: Of<'wfrpWeaponFlaw'>): Segment[] => [
            seg('summary.effects.wfrpWeaponFlaw', {
                flaw: e.flaw,
                hasGroups: e.groups ? 'yes' : 'no',
                groups: e.groups?.join(', ') ?? '',
            }),
        ],
        apply,
    },
    defaults: { flaw: 'dangerous', ignore: true },
} as const;

export const damageBonus = {
    kind: 'wfrpDamageBonus',
    row: {
        kind: 'wfrpDamageBonus',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'attack',
                input: 'select',
                options: options(['melee', 'ranged']),
            },
            num('value'),
            {
                name: 'when',
                input: 'select',
                optional: true,
                options: options(['advantage', 'charge']),
            },
            { name: 'ignoreFlaws', input: 'strings', optional: true },
        ],
        describe: (e: Of<'wfrpDamageBonus'>): Segment[] => [
            seg('summary.effects.wfrpDamageBonus', {
                attack: e.attack,
                value: e.value,
                when: e.when ?? 'always',
                hasIgnore: e.ignoreFlaws ? 'yes' : 'no',
                ignore: e.ignoreFlaws?.join(', ') ?? '',
            }),
        ],
        apply,
    },
    defaults: { attack: 'melee', value: 1 },
} as const;

export const fearless = {
    kind: 'wfrpFearless',
    row: {
        kind: 'wfrpFearless',
        static: true,
        pickable: false,
        fields: [{ name: 'group', input: 'text' }],
        describe: (e: Of<'wfrpFearless'>): Segment[] => [
            seg('summary.effects.wfrpFearless', {
                group: e.group.replace(/^=/, ''),
            }),
        ],
        apply,
    },
    defaults: { group: '' },
} as const;

export const advanceMod = {
    kind: 'wfrpAdvanceMod',
    row: {
        kind: 'wfrpAdvanceMod',
        static: true,
        pickable: false,
        fields: [
            { name: 'skill', input: 'text' },
            { name: 'inCareer', input: 'toggle', optional: true },
            num('flatCost', true),
            { name: 'exceptSpec', input: 'strings', optional: true },
        ],
        describe: (e: Of<'wfrpAdvanceMod'>): Segment[] => [
            seg('summary.effects.wfrpAdvanceMod', {
                skill: e.skill,
                inCareer: e.inCareer ? 'yes' : 'no',
                hasFlat: e.flatCost ? 'yes' : 'no',
                flat: e.flatCost ?? 0,
            }),
        ],
        apply,
    },
    defaults: { skill: 'art', inCareer: true },
} as const;

export const spellPick = {
    kind: 'wfrpSpellPick',
    row: {
        kind: 'wfrpSpellPick',
        static: true,
        pickable: false,
        fields: [
            { name: 'spellLists', input: 'strings' },
            num('count'),
            {
                name: 'xp',
                input: 'select',
                optional: true,
                options: options(SPELL_XP_KINDS),
            },
        ],
        describe: (e: Of<'wfrpSpellPick'>): Segment[] => [
            seg('summary.effects.wfrpSpellPick', {
                lists: e.spellLists.join(', '),
                count: e.count,
                hasXp: e.xp ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { spellLists: [], count: 1 },
} as const;

export const sessionPower = {
    kind: 'wfrpSessionPower',
    row: {
        kind: 'wfrpSessionPower',
        static: true,
        pickable: false,
        fields: [
            {
                name: 'power',
                input: 'select',
                options: options(SESSION_POWERS),
            },
            { name: 'test', input: 'text', optional: true },
            {
                name: 'when',
                input: 'select',
                optional: true,
                options: options(WFRP_SITUATIONS),
                optionsKeyPrefix: 'summary.effects.wfrpSituations',
            },
        ],
        describe: (e: Of<'wfrpSessionPower'>): Segment[] => [
            seg('summary.effects.wfrpSessionPower', {
                power: e.power,
                hasTest: e.test ? 'yes' : 'no',
                test: e.test ?? '',
            }),
        ],
        apply,
    },
    defaults: { power: 'autoPass' },
} as const;

export const fortuneMax = {
    kind: 'wfrpFortuneMax',
    row: {
        kind: 'wfrpFortuneMax',
        static: true,
        pickable: false,
        fields: [num('add')],
        describe: (e: Of<'wfrpFortuneMax'>): Segment[] => [
            seg('summary.effects.wfrpFortuneMax', { add: e.add }),
        ],
        apply,
    },
    defaults: { add: 1 },
} as const;

export const TALENT_ROWS = [
    testMod,
    conditionGuard,
    attackModFloor,
    weaponFlaw,
    damageBonus,
    fearless,
    advanceMod,
    spellPick,
    sessionPower,
    fortuneMax,
] as const;
