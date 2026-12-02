import type { AbilityCore } from '../lib/abilities';

import type { Choice } from '@/types/choices';

export interface FeatMechanics {
    abilities?: Array<{ id: string; name: string; core: AbilityCore }>;
    choices?: Choice[];
}

const asi = (
    points: number,
    max: number,
    abilities?: Choice['abilities']
): Choice => ({
    id: 'ability-score-increase',
    label: 'Ability Score Increase',
    level: 1,
    count: 1,
    kind: 'abilityScore',
    points,
    max,
    ...(abilities && { abilities }),
});

const MI_LISTS = ['Cleric', 'Druid', 'Wizard'];

// no SRD background grants these, but the feat text allows them
export const EXTRA_MAGIC_INITIATE_LISTS = ['Druid'];

// system effects are outside the core effect union; AbilitySchema validates them at build
const rollMod = (e: object): AbilityCore['effects'][number] =>
    ({ kind: 'rollModifier', ...e }) as unknown as AbilityCore['effects'][number];

const boon: FeatMechanics = { abilities: [], choices: [asi(1, 30)] };

export const FEAT_MECHANICS: Record<string, FeatMechanics> = {
    'srd-2024_alert': {
        abilities: [
            {
                id: 'initiative-proficiency',
                name: 'Initiative Proficiency',
                core: {
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'modifyStat',
                            stat: 'initiative',
                            flat: { formula: 'prof' },
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_magic-initiate': {
        abilities: [],
        choices: [
            {
                id: 'cantrips',
                label: 'Two Cantrips',
                level: 1,
                count: 2,
                kind: 'spell',
                spells: { lists: MI_LISTS, minLevel: 0, maxLevel: 0 },
            },
            {
                id: 'level-one-spell',
                label: 'Level One Spell',
                level: 1,
                count: 1,
                kind: 'spell',
                spells: { lists: MI_LISTS, minLevel: 1, maxLevel: 1 },
                grant: {
                    uses: 1,
                    rest: 'long',
                    castLevel: 1,
                    via: 'slotOrGrant',
                },
            },
        ],
    },
    'srd-2024_skilled': {
        abilities: [],
        choices: [
            {
                id: 'skills',
                label: 'Skills',
                level: 1,
                count: 3,
                kind: 'skill',
            },
        ],
    },
    'srd-2024_ability-score-improvement': {
        abilities: [],
        choices: [asi(2, 20)],
    },
    'srd-2024_grappler': {
        abilities: [],
        choices: [asi(1, 20, ['strength', 'dexterity'])],
    },
    'srd-2024_archery': {
        abilities: [
            {
                id: 'archery',
                name: 'Archery',
                core: {
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'modifyStat',
                            stat: 'attackBonus',
                            flat: 2,
                            attackKind: 'ranged',
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_defense': {
        abilities: [
            {
                id: 'defense',
                name: 'Defense',
                core: {
                    trigger: { event: 'passive' },
                    condition: {
                        type: 'armorWorn',
                        categories: ['light', 'medium', 'heavy'],
                    },
                    effects: [{ kind: 'modifyStat', stat: 'armor', flat: 1 }],
                },
            },
        ],
    },
    'srd-2024_two-weapon-fighting': {
        abilities: [
            {
                id: 'two-weapon-fighting',
                name: 'Two-Weapon Fighting',
                core: {
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'flag', flag: 'twoWeaponFighting' }],
                },
            },
        ],
    },
    'extra_inspiring-leader': {
        abilities: [
            {
                id: 'bolstering-performance',
                name: 'Bolstering Performance',
                core: {
                    trigger: { event: 'action' },
                    limits: { perRest: { rest: 'short', uses: 1 } },
                    maxTargets: 6,
                    effects: [
                        {
                            kind: 'tempHp',
                            amount: {
                                formula: 'hero_level + max(wis_mod, cha_mod)',
                            },
                            target: 'eventTarget',
                        },
                    ],
                },
            },
        ],
        choices: [asi(1, 20, ['wisdom', 'charisma'])],
    },
    'srd-2024_boon-of-combat-prowess': {
        ...boon,
        abilities: [
            {
                id: 'peerless-aim',
                name: 'Peerless Aim',
                core: {
                    trigger: { event: 'passive' },
                    limits: { perTurn: 1 },
                    effects: [
                        rollMod({
                            roll: 'attack',
                            mode: 'missToHit',
                            maxMiss: 20,
                        }),
                    ],
                },
            },
        ],
    },
    'srd-2024_boon-of-dimensional-travel': boon,
    'srd-2024_boon-of-fate': {
        ...boon,
        abilities: [
            {
                id: 'improve-fate',
                name: 'Improve Fate',
                core: {
                    trigger: { event: 'passive' },
                    limits: { perBattle: 1 },
                    effects: [
                        rollMod({
                            roll: 'd20',
                            mode: 'addDice',
                            dice: '2d4',
                            rangeFeet: 60,
                            target: 'allAllies',
                        }),
                        rollMod({
                            roll: 'd20',
                            mode: 'addDice',
                            dice: '2d4',
                            rangeFeet: 60,
                            target: 'allEnemies',
                        }),
                    ],
                },
            },
        ],
    },
    'srd-2024_great-weapon-fighting': {
        abilities: [
            {
                id: 'great-weapon-fighting',
                name: 'Great Weapon Fighting',
                core: {
                    trigger: { event: 'passive' },
                    condition: {
                        type: 'all',
                        conditions: [
                            { type: 'attackKind', kind: 'melee' },
                            {
                                type: 'weaponTrait',
                                traits: ['twoHanded', 'versatile'],
                            },
                        ],
                    },
                    effects: [
                        rollMod({
                            roll: 'damage',
                            mode: 'floor',
                            min: 3,
                        }),
                    ],
                },
            },
        ],
    },
    'srd-2024_savage-attacker': {
        abilities: [
            {
                id: 'savage-attacker',
                name: 'Savage Attacker',
                core: {
                    trigger: { event: 'passive' },
                    condition: {
                        type: 'not',
                        condition: { type: 'attackKind', kind: 'magic' },
                    },
                    limits: { perTurn: 1 },
                    effects: [
                        rollMod({
                            roll: 'damage',
                            mode: 'keepHigher',
                        }),
                    ],
                },
            },
        ],
    },
    'srd-2024_boon-of-irresistible-offense': {
        ...boon,
        abilities: [
            {
                id: 'overwhelming-strike',
                name: 'Overwhelming Strike',
                core: {
                    trigger: { event: 'hit', role: 'attacker' },
                    condition: { type: 'critical' },
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: {
                                formula:
                                    '10 + 2 * max(max(max(str_mod, dex_mod), max(con_mod, int_mod)), max(wis_mod, cha_mod))',
                            },
                            target: 'eventTarget',
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_boon-of-spell-recall': {
        ...boon,
        abilities: [
            {
                id: 'spell-recall',
                name: 'Spell Recall',
                core: {
                    trigger: {
                        event: 'spellCast',
                        phase: 'after',
                        role: 'caster',
                        whose: 'self',
                        spellLevels: [1, 2, 3, 4],
                    },
                    limits: { chance: 25 },
                    effects: [
                        { kind: 'restoreSpellSlot', count: 1, target: 'self' },
                    ],
                },
            },
        ],
    },
    'srd-2024_boon-of-the-night-spirit': boon,
    'srd-2024_boon-of-truesight': {
        ...boon,
        abilities: [
            {
                id: 'truesight',
                name: 'Truesight',
                core: {
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'flag',
                            flag: 'sense',
                            sense: 'truesight',
                            range: 60,
                        },
                    ],
                },
            },
        ],
    },
};
