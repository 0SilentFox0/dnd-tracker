import { apply, num, type Of, options } from './ability-effect-row-kit';

import { seg, type Segment } from '@/lib/utils/battle/kit';

export const fortune = {
    kind: 'wfrpFortune',
    row: {
        kind: 'wfrpFortune',
        static: false,
        pickable: false,
        fields: [
            {
                name: 'pool',
                input: 'select',
                options: options(['fortune', 'fate']),
            },
            num('gain'),
            num('perSl', true),
            num('rounds', true),
            { name: 'onlyAtZero', input: 'toggle', optional: true },
        ],
        describe: (e: Of<'wfrpFortune'>): Segment[] => [
            seg('summary.effects.wfrpFortune', {
                pool: e.pool,
                gain: e.gain,
                hasPerSl: e.perSl ? 'yes' : 'no',
                perSl: e.perSl ?? 0,
                zero: e.onlyAtZero ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { pool: 'fortune', gain: 1 },
} as const;

export const cleanse = {
    kind: 'wfrpCleanse',
    row: {
        kind: 'wfrpCleanse',
        static: false,
        pickable: false,
        fields: [
            { name: 'conditions', input: 'strings' },
            num('levels'),
            num('perSl', true),
            {
                name: 'affects',
                input: 'select',
                options: options(['self', 'targets']),
            },
            { name: 'casterCost', input: 'text', optional: true },
            { name: 'ifClean', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpCleanse'>): Segment[] => [
            seg('summary.effects.wfrpCleanse', {
                conditions:
                    typeof e.conditions === 'string'
                        ? e.conditions
                        : e.conditions.join(', '),
                levels: e.levels === 'all' ? 0 : e.levels,
                all: e.levels === 'all' ? 'yes' : 'no',
                hasPerSl: e.perSl ? 'yes' : 'no',
                perSl: e.perSl ?? 0,
                target: e.affects,
                clean: e.ifClean ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { conditions: ['fatigued'], levels: 1, affects: 'targets' },
} as const;

export const spellList = {
    kind: 'wfrpSpellList',
    row: {
        kind: 'wfrpSpellList',
        static: true,
        pickable: false,
        fields: [{ name: 'spellLists', input: 'strings' }],
        describe: (e: Of<'wfrpSpellList'>): Segment[] => [
            seg('summary.effects.wfrpSpellList', {
                lists: e.spellLists.join(', '),
            }),
        ],
        apply,
    },
    defaults: { spellLists: [] },
} as const;

export const suffocate = {
    kind: 'wfrpSuffocate',
    row: {
        kind: 'wfrpSuffocate',
        static: true,
        pickable: false,
        fields: [],
        describe: (): Segment[] => [seg('summary.effects.wfrpSuffocate')],
        apply,
    },
    defaults: {},
} as const;

export const channelGain = {
    kind: 'wfrpChannelGain',
    row: {
        kind: 'wfrpChannelGain',
        static: false,
        pickable: false,
        fields: [num('perWounds')],
        describe: (e: Of<'wfrpChannelGain'>): Segment[] => [
            seg('summary.effects.wfrpChannelGain', { per: e.perWounds }),
        ],
        apply,
    },
    defaults: { perWounds: 2 },
} as const;

export const denyAdvantage = {
    kind: 'wfrpDenyAdvantage',
    row: {
        kind: 'wfrpDenyAdvantage',
        static: true,
        pickable: false,
        fields: [{ name: 'attackerTags', input: 'strings' }],
        describe: (e: Of<'wfrpDenyAdvantage'>): Segment[] => [
            seg('summary.effects.wfrpDenyAdvantage', {
                tags: e.attackerTags.join(', '),
            }),
        ],
        apply,
    },
    defaults: { attackerTags: ['undead'] },
} as const;

export const slay = {
    kind: 'wfrpSlay',
    row: {
        kind: 'wfrpSlay',
        static: false,
        pickable: false,
        fields: [
            { name: 'ifZeroWounds', input: 'toggle', optional: true },
            { name: 'noRaise', input: 'toggle', optional: true },
        ],
        describe: (e: Of<'wfrpSlay'>): Segment[] => [
            seg('summary.effects.wfrpSlay', {
                zero: e.ifZeroWounds ? 'yes' : 'no',
                noRaise: e.noRaise ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: {},
} as const;

export const backfire = {
    kind: 'wfrpBackfire',
    row: {
        kind: 'wfrpBackfire',
        static: false,
        pickable: false,
        fields: [
            { name: 'damage', input: 'text' },
            { name: 'plusSl', input: 'toggle', optional: true },
        ],
        describe: (e: Of<'wfrpBackfire'>): Segment[] => [
            seg('summary.effects.wfrpBackfire', {
                damage: e.damage,
                plusSl: e.plusSl ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { damage: '1d10', plusSl: true },
} as const;

export const castVariant = {
    kind: 'wfrpCastVariant',
    row: {
        kind: 'wfrpCastVariant',
        static: false,
        pickable: false,
        fields: [
            num('bonus', true),
            {
                name: 'ignore',
                input: 'select',
                optional: true,
                options: options(['metalAp']),
            },
            { name: 'noDamage', input: 'toggle', optional: true },
            { name: 'attribute', input: 'text', optional: true },
            { name: 'extra', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpCastVariant'>): Segment[] => [
            seg('summary.effects.wfrpCastVariant', {
                hasBonus: e.bonus ? 'yes' : 'no',
                bonus: e.bonus ?? 0,
                metal: e.ignore ? 'yes' : 'no',
                noDamage: e.noDamage ? 'yes' : 'no',
            }),
        ],
        apply,
    },
    defaults: { bonus: 1 },
} as const;

export const martyr = {
    kind: 'wfrpMartyr',
    row: {
        kind: 'wfrpMartyr',
        static: false,
        pickable: false,
        fields: [],
        describe: (): Segment[] => [seg('summary.effects.wfrpMartyr')],
        apply,
    },
    defaults: {},
} as const;

export const invisible = {
    kind: 'wfrpInvisible',
    row: {
        kind: 'wfrpInvisible',
        static: false,
        pickable: false,
        fields: [],
        describe: (): Segment[] => [seg('summary.effects.wfrpInvisible')],
        apply,
    },
    defaults: {},
} as const;

export const attackGate = {
    kind: 'wfrpAttackGate',
    row: {
        kind: 'wfrpAttackGate',
        static: false,
        pickable: false,
        fields: [
            { name: 'test', input: 'text' },
            { name: 'difficulty', input: 'text', optional: true },
        ],
        describe: (e: Of<'wfrpAttackGate'>): Segment[] => [
            seg('summary.effects.wfrpAttackGate', {
                test: e.test,
                difficulty: e.difficulty ?? 'average',
            }),
        ],
        apply,
    },
    defaults: { test: 'cool', difficulty: 'average' },
} as const;
