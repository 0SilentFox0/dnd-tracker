import {
    BREATH_DEFAULT_RANGE_FT,
    NIGHT_VISION_FT,
    RANGED_DEFAULT_RANGE_FT,
} from './constants';

import {
    type Effect,
    type ParamDef,
    type Recipe,
    type RecipeValues,
    type Trigger,
} from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import {
    BREATH_KINDS,
    CREATURE_TRAITS,
    PASSION_GROUP_MAX,
    PSYCHOLOGY_KINDS,
    TRAIT_SIZES,
} from '@/systems/wfrp/rules/traits/kinds';

const PASSIVE: Trigger = { event: 'passive' };

const num = (key: string, def: number, min: number, max: number): ParamDef => ({
    key,
    kind: 'number',
    default: def,
    min,
    max,
});

const select = (
    key: string,
    def: string,
    options: readonly string[]
): ParamDef => ({ key, kind: 'select', default: def, options });

const MAGICAL = select('magical', 'no', ['no', 'yes']);

// the static Effect type leaves the system kinds out (see AnyEffect); the ability schema takes them at run time
const trait = (e: WfrpEffect) => e as unknown as Effect;

const passive = (
    id: string,
    params: ParamDef[],
    effects: (v: RecipeValues) => Effect[]
): Recipe => ({
    id,
    category: 'traits',
    scopes: ['ability'],
    textKey: `wfrpTraits.recipes.${id}`,
    params,
    build: (v, ctx) => ({
        ability: { name: ctx.name, trigger: PASSIVE, effects: effects(v) },
    }),
});

const note = (id: string): Recipe => ({
    id,
    category: 'traits',
    scopes: ['ability'],
    textKey: `wfrpTraits.recipes.${id}`,
    params: [],
    build: (_v, ctx) => ({
        ability: {
            name: ctx.name,
            trigger: PASSIVE,
            effects: [{ kind: 'note', text: ctx.name }],
        },
    }),
});

const creature = (id: string, kind: (typeof CREATURE_TRAITS)[number]): Recipe =>
    passive(id, [], () => [trait({ kind: 'wfrpCreature', trait: kind })]);

const groupOf = (name: string): string =>
    (/\(([^)]+)\)/.exec(name)?.[1] ?? name).trim().slice(0, PASSION_GROUP_MAX);

const passion = (id: 'frenzy' | 'hatred' | 'animosity'): Recipe => ({
    id,
    category: 'traits',
    scopes: ['ability'],
    textKey: `wfrpTraits.recipes.${id}`,
    params: [],
    build: (_v, ctx) => ({
        ability: {
            name: ctx.name,
            trigger: PASSIVE,
            effects: [
                trait({
                    kind: 'wfrpPassion',
                    passion: id,
                    ...(id !== 'frenzy' && { group: groupOf(ctx.name) }),
                }),
            ],
        },
    }),
});

const attack = (
    id: 'bite' | 'claw' | 'weapon' | 'breath' | 'ranged',
    extra: ParamDef[] = []
) =>
    passive(id, [num('damage', 3, 0, 30), ...extra, MAGICAL], (v) => [
        trait({
            kind: 'wfrpAttack',
            attack: id,
            damage: Number(v.damage),
            ...((id === 'breath' || id === 'ranged') && {
                rangeFt: Number(v.rangeFt),
            }),
            ...(id === 'breath' &&
                v.breath &&
                v.breath !== 'none' && {
                    breath: v.breath as (typeof BREATH_KINDS)[number],
                }),
            ...(v.magical === 'yes' && { magical: true as const }),
        }),
    ]);

export const TRAIT_RECIPES: readonly Recipe[] = [
    passive('armour', [num('ap', 1, 0, 12)], (v) => [
        trait({
            kind: 'wfrpArmour',
            head: Number(v.ap),
            body: Number(v.ap),
            arm: Number(v.ap),
            leg: Number(v.ap),
        }),
    ]),
    passive('ward', [num('value', 9, 1, 10)], (v) => [
        trait({ kind: 'wfrpWard', value: Number(v.value) }),
    ]),
    passive('size', [select('size', 'large', TRAIT_SIZES)], (v) => [
        trait({
            kind: 'wfrpSize',
            size: v.size as (typeof TRAIT_SIZES)[number],
        }),
    ]),
    passive(
        'fear',
        [
            select('psychology', 'fear', PSYCHOLOGY_KINDS),
            num('value', 1, 1, 10),
        ],
        (v) => [
            trait({
                kind: 'wfrpPsychology',
                psychology: v.psychology as (typeof PSYCHOLOGY_KINDS)[number],
                value: Number(v.value),
            }),
        ]
    ),
    passion('frenzy'),
    passion('hatred'),
    passion('animosity'),
    passive('regenerate', [], () => [trait({ kind: 'wfrpRegenerate' })]),
    attack('bite'),
    attack('claw'),
    attack('weapon'),
    attack('breath', [
        num('rangeFt', BREATH_DEFAULT_RANGE_FT, 5, 600),
        select('breath', 'none', ['none', ...BREATH_KINDS]),
    ]),
    attack('ranged', [num('rangeFt', RANGED_DEFAULT_RANGE_FT, 5, 600)]),
    passive('nightVision', [], () => [
        {
            kind: 'flag',
            flag: 'sense',
            sense: 'darkvision',
            range: NIGHT_VISION_FT,
        },
    ]),
    creature('undead', 'undead'),
    creature('daemonic', 'daemonic'),
    creature('bestial', 'bestial'),
    creature('construct', 'construct'),
    note('hardy'),
    passive('flier', [], () => [
        trait({ kind: 'wfrpCreature', trait: 'fly' }),
        { kind: 'flag', flag: 'ignoreDifficultTerrain' },
    ]),
    creature('swarm', 'swarm'),
    creature('painless', 'painless'),
];
