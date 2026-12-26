import type { AbilityCore } from '../lib/abilities';

import type { Condition } from '@/lib/utils/abilities/schema';
import type { Choice } from '@/systems/d20/types/choices';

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

const bound = (c: Choice): Choice => ({ ...c, bindsAbility: true });

const MI_LISTS = ['Cleric', 'Druid', 'Wizard'];

// no SRD background grants these, but the feat text allows them
export const EXTRA_MAGIC_INITIATE_LISTS = ['Druid'];

// system effects are outside the core effect union; AbilitySchema validates them at build
const sysEffect = (e: object): AbilityCore['effects'][number] =>
    e as unknown as AbilityCore['effects'][number];

const rollMod = (e: object) => sysEffect({ kind: 'rollModifier', ...e });

const ABILITY_OPTIONS: Choice['options'] = (
    ['intelligence', 'wisdom', 'charisma'] as const
).map((id) => ({
    id,
    name: id[0].toUpperCase() + id.slice(1),
    abilities: [],
}));

const DAMAGE_EXCEPT_PSYCHIC_RADIANT = [
    'acid',
    'bludgeoning',
    'cold',
    'fire',
    'force',
    'lightning',
    'necrotic',
    'piercing',
    'poison',
    'slashing',
    'thunder',
];

const lightAt = (level: 'bright' | 'dim' | 'darkness'): Condition => ({
    type: 'inLight',
    who: 'self',
    level,
});

const dimOrDark: Condition = {
    type: 'any',
    conditions: [lightAt('dim'), lightAt('darkness')],
};

const SHADOW_FORM = 'custom:shadow-form';

const SHADOW_ROUNDS = { rounds: 100 };

// the light is read on the bearer's turn start and after each of their moves; an anchor state carries the 11 resistances so one endEffect drops them all
const shadowForm = (trigger: AbilityCore['trigger'], id: string) => [
    {
        id,
        name: 'Shadowy Form',
        core: {
            trigger,
            condition: dimOrDark,
            effects: [
                {
                    kind: 'applyCondition',
                    condition: SHADOW_FORM,
                    duration: SHADOW_ROUNDS,
                    target: 'self',
                },
                ...DAMAGE_EXCEPT_PSYCHIC_RADIANT.map(
                    (damageType): AbilityCore['effects'][number] => ({
                        kind: 'flag',
                        flag: 'resistance',
                        damageType,
                        percent: 50,
                        duration: SHADOW_ROUNDS,
                        target: 'self',
                        linkedToCondition: SHADOW_FORM,
                    })
                ),
            ],
        } as AbilityCore,
    },
    {
        id: `${id}-end`,
        name: 'Shadowy Form ends',
        core: {
            trigger,
            condition: lightAt('bright'),
            effects: [
                {
                    kind: 'endEffect',
                    target: 'self',
                    match: { condition: SHADOW_FORM },
                },
            ],
        } as AbilityCore,
    },
];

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
            {
                id: 'initiative-swap',
                name: 'Initiative Swap',
                core: {
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'flag', flag: 'initiativeSwap' }],
                },
            },
        ],
    },
    'srd-2024_magic-initiate': {
        abilities: [],
        choices: [
            {
                id: 'spellcasting-ability',
                label: 'Spellcasting Ability',
                level: 1,
                count: 1,
                kind: 'option',
                bindsAbility: true,
                options: ABILITY_OPTIONS,
            },
            {
                id: 'cantrips',
                label: 'Two Cantrips',
                level: 1,
                count: 2,
                kind: 'spell',
                spells: { lists: MI_LISTS, minLevel: 0, maxLevel: 0 },
                castWithBound: true,
            },
            {
                id: 'level-one-spell',
                label: 'Level One Spell',
                level: 1,
                count: 1,
                kind: 'spell',
                spells: { lists: MI_LISTS, minLevel: 1, maxLevel: 1 },
                castWithBound: true,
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
        abilities: [
            {
                id: 'punch-and-grab',
                name: 'Punch and Grab',
                core: {
                    trigger: {
                        event: 'hit',
                        role: 'attacker',
                        attackKind: 'melee',
                    },
                    condition: { type: 'weaponTrait', traits: ['unarmed'] },
                    limits: { perTurn: 1 },
                    effects: [
                        sysEffect({
                            kind: 'd20Grapple',
                            target: 'eventTarget',
                        }),
                    ],
                },
            },
            {
                id: 'attack-advantage',
                name: 'Attack Advantage',
                core: {
                    trigger: {
                        event: 'attack',
                        phase: 'before',
                        role: 'attacker',
                    },
                    condition: {
                        type: 'targetHasCondition',
                        condition: 'grappled',
                        bySelf: true,
                    },
                    effects: [
                        {
                            kind: 'flag',
                            flag: 'advantage',
                            attackKind: 'all',
                            target: 'self',
                        },
                    ],
                },
            },
            {
                id: 'fast-wrestler',
                name: 'Fast Wrestler',
                core: {
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'flag', flag: 'dragFree' }],
                },
            },
        ],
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
                    trigger: { event: 'rest', kind: 'any' },
                    maxTargets: 6,
                    effects: [
                        {
                            kind: 'tempHp',
                            amount: { formula: 'hero_level + chosen_mod' },
                            target: 'allAllies',
                        },
                    ],
                },
            },
        ],
        choices: [bound(asi(1, 20, ['wisdom', 'charisma']))],
    },
    'srd-2024_boon-of-combat-prowess': {
        ...boon,
        abilities: [
            {
                id: 'peerless-aim',
                name: 'Peerless Aim',
                core: {
                    trigger: { event: 'passive' },
                    limits: { perTurn: 1, untilOwnTurn: true },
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
        choices: [bound(asi(1, 30, ['strength', 'dexterity']))],
        abilities: [
            {
                id: 'overcome-defenses',
                name: 'Overcome Defenses',
                core: {
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'flag',
                            flag: 'ignoreResistance',
                            damageTypes: [
                                'bludgeoning',
                                'piercing',
                                'slashing',
                            ],
                        },
                    ],
                },
            },
            {
                id: 'overwhelming-strike',
                name: 'Overwhelming Strike',
                core: {
                    trigger: { event: 'hit', role: 'attacker' },
                    condition: { type: 'critical' },
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: { formula: 'chosen_score' },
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
                    },
                    limits: { chance: 25 },
                    effects: [
                        {
                            kind: 'restoreSpellSlot',
                            count: 1,
                            level: 'cast',
                            maxSlotLevel: 4,
                            target: 'self',
                        },
                    ],
                },
            },
        ],
    },
    'srd-2024_boon-of-the-night-spirit': {
        ...boon,
        abilities: [
            {
                id: 'merge-with-shadows',
                name: 'Merge with Shadows',
                core: {
                    trigger: { event: 'bonusAction' },
                    condition: dimOrDark,
                    effects: [
                        {
                            kind: 'applyCondition',
                            condition: 'invisible',
                            duration: { rounds: 10 },
                            endsOn: ['ownAction'],
                            target: 'self',
                        },
                    ],
                },
            },
            ...shadowForm({ event: 'turnStart' }, 'shadowy-form-turn'),
            ...shadowForm(
                { event: 'moved', cause: 'voluntary' },
                'shadowy-form-move'
            ),
        ],
    },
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
