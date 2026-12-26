import type { SpellRow } from '../lib/types';
import { HOUR, MINUTE, rounds, SPELL_DURATION, TEN_MINUTES } from './durations';
import { endsOnOwnAction } from './grants';

import { ROUNDS_PER_DAY } from '@/lib/constants/duration';
import type {
    NonRandomEffect,
    StaticEffect,
} from '@/lib/utils/abilities/schema';
import type {
    ChooseOneOption,
    NaturalWeaponEffect,
    SpellEffect,
    SpellTargeting,
    SpellZone,
    SummonInlineEffect,
} from '@/lib/utils/spells/model/schema';

type Override = Partial<
    Omit<SpellRow, 'slug' | 'name' | 'level' | 'groupId' | 'description'>
>;

// the spell's own duration, resolved by the converter
const LONG = SPELL_DURATION;

const SELF: SpellTargeting = { kind: 'self' };

export const DIVINATION_TARGETED = [
    'foresight',
    'guidance',
    'hunters-mark',
    'mind-spike',
    'telepathic-bond',
    'tongues',
    'true-seeing',
    'detect-thoughts',
    'locate-creature',
    'scrying',
    'sending',
].map((slug) => `srd-2024_${slug}`);

const divinationWard = (n: number): SpellEffect => ({
    kind: 'flag',
    flag: 'spellImmunity',
    spellIds: DIVINATION_TARGETED,
    duration: rounds(n),
});

// Mask picks any type but the target's own; the option list is capped at 12 with False Aura
const MASK_TYPES = [
    'beast',
    'celestial',
    'construct',
    'dragon',
    'elemental',
    'fey',
    'fiend',
    'humanoid',
    'monstrosity',
    'plant',
    'undead',
];

const DISPEL_TYPES = ['celestial', 'elemental', 'fey', 'fiend', 'undead'];

const touch = (range = 5): SpellTargeting => ({ kind: 'ally', range });

const AUTO = { kind: 'auto' } as const;

const marker = (id: string, n = LONG): SpellEffect => ({
    kind: 'mark',
    markId: id,
    positive: true,
    duration: rounds(n),
});

const note = (text: string): Extract<NonRandomEffect, { kind: 'note' }> => ({
    kind: 'note',
    text,
});

const flightOf = (feet: number, n: number): SpellEffect => ({
    kind: 'movementMode',
    mode: 'fly',
    feet,
    duration: rounds(n),
});

const save = (
    ability: 'strength' | 'dexterity' | 'constitution' | 'wisdom' | 'charisma',
    onSuccess: 'none' | 'half' = 'none'
) => ({ kind: 'save' as const, ability, onSuccess });

// no mechanical engine concept for the spell: a duration marker (so slot spend and concentration mean something) plus a log line
const narrative = (
    id: string,
    text: string,
    duration?: number,
    targeting: SpellTargeting = SELF
): Override => ({
    targeting,
    resolution: AUTO,
    spellEffects: duration ? [marker(id, duration), note(text)] : [note(text)],
});

const sheet = (
    amount: number,
    unit: 'minute' | 'hour' | 'day',
    modifiers?: StaticEffect[]
): SpellEffect => ({
    kind: 'sheetEffect',
    duration: { amount, unit },
    ...(modifiers ? { modifiers } : {}),
});

const askDm = (): SpellEffect => ({ kind: 'askDm' });

const utility = (
    targeting: SpellTargeting = SELF,
    extra: SpellEffect[] = []
): Override => ({
    executionMode: 'utility',
    targeting,
    resolution: AUTO,
    spellEffects: extra,
});

const askAndSheet = (amount: number, unit: 'minute' | 'hour' | 'day') => [
    sheet(amount, unit),
    askDm(),
];

const aimPoint = (range: number): SpellTargeting => ({
    kind: 'template',
    shape: 'circle',
    size: 5,
    side: 'all',
    maxTargets: 20,
    exact: true,
    range,
});

const STUDY_ILLUSION = { study: 'investigation' } as const;

const cubeZone = (
    size: number,
    range: number,
    zone: SpellZone
): SpellTargeting => ({
    kind: 'template',
    shape: 'cube',
    size,
    side: 'all',
    maxTargets: 20,
    range,
    zone,
});

const moveDouble = (
    label: string,
    range: number,
    feet: number
): SpellEffect => ({
    kind: 'grantCast',
    label,
    cost: 'action',
    duration: rounds(LONG),
    cast: {
        targeting: aimPoint(range),
        resolution: AUTO,
        dice: 0,
        moveSummonFeet: feet as 60,
        effects: [
            note(
                'The illusion moves; the caster can gesture and speak through it.'
            ),
        ],
    },
});

const FORBIDDANCE_BURN = {
    who: {
        tags: [
            'aberration',
            'celestial',
            'elemental',
            'fey',
            'fiend',
            'undead',
        ],
    },
    effects: [
        {
            kind: 'dealDamage' as const,
            amount: '5d10',
            damageType: 'radiant',
        },
    ],
};

const worldTravel = (companions: number): SpellEffect => ({
    kind: 'worldTravel',
    companions,
});

const withTravel = (o: Override, companions: number): Override => ({
    ...o,
    spellEffects: [...(o.spellEffects ?? []), worldTravel(companions)],
});

const WEATHERS = ['clear', 'rain', 'storm', 'snow', 'blizzard', 'fog'] as const;

const effects = (
    targeting: SpellTargeting,
    spellEffects: SpellEffect[],
    resolution: Override['resolution'] = AUTO
): Override => ({ targeting, resolution, spellEffects });

const cond = (
    condition: string,
    n: number,
    extra: { saveEnds?: boolean } = {}
): NonRandomEffect => ({
    kind: 'applyCondition',
    condition,
    duration: rounds(n),
    ...(extra.saveEnds && { saveEnds: { ability: 'wisdom' as const } }),
});

const resist = (damageType: string): NonRandomEffect => ({
    kind: 'flag',
    flag: 'resistance',
    damageType,
    percent: 50,
    duration: rounds(LONG),
});

const noCasting = {
    effects: [
        {
            kind: 'flag' as const,
            flag: 'spellFailure' as const,
            percent: 100,
            verbalOnly: true as const,
            duration: rounds(1),
        },
        cond('deafened', 1),
        {
            kind: 'flag' as const,
            flag: 'resistance' as const,
            damageType: 'thunder',
            percent: 100,
            duration: rounds(1),
        },
    ],
};

const area = (
    side: 'ally' | 'enemy',
    maxTargets: number,
    range: number
): SpellTargeting => ({ kind: 'area', side, maxTargets, range });

const sphereZone = (
    size: number,
    range: number,
    zone: SpellZone
): SpellTargeting => ({
    kind: 'template',
    shape: 'circle',
    size,
    side: 'all',
    maxTargets: 20,
    range,
    zone,
});

const REVIVE_PENALTY: SpellEffect[] = [
    {
        kind: 'modifyStat',
        stat: 'attackBonus',
        flat: -4,
        duration: rounds(LONG),
    },
    {
        kind: 'modifyStat',
        stat: 'savingThrow',
        flat: -4,
        duration: rounds(LONG),
    },
];

const raise = (
    amount: Extract<NonRandomEffect, { kind: 'heal' }>['amount'],
    penalty: boolean
): Override =>
    effects({ kind: 'allyDead', range: 5 }, [
        { kind: 'heal', amount, revive: true },
        ...(penalty ? REVIVE_PENALTY : []),
    ]);

const hostileSave = (
    targeting: SpellTargeting,
    ability: Parameters<typeof save>[0],
    spellEffects: SpellEffect[]
): Override => effects(targeting, spellEffects, save(ability));

const unit = (
    name: string,
    size: SummonInlineEffect['size'],
    ac: number,
    hp: number | null,
    over: Partial<SummonInlineEffect> = {}
): SummonInlineEffect => ({
    kind: 'summonInline',
    name,
    size,
    ac,
    hp,
    count: 1,
    duration: rounds(LONG),
    ...over,
});

const guardianStrike = {
    save: { ability: 'dexterity' as const },
    saveHalf: true as const,
    effects: [
        {
            kind: 'dealDamage' as const,
            amount: 20,
            damageType: 'radiant',
        },
    ],
};

const breath = (damageType: string): NonRandomEffect => ({
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType,
});

const DRACONIC_TYPES = ['acid', 'cold', 'fire', 'lightning', 'poison'] as const;

const draconicSpirit = (damageType: string): SummonInlineEffect =>
    unit(`Draconic Spirit (${damageType})`, 'large', 14, 50, {
        speed: 30,
        attacks: [
            {
                name: 'Rend',
                attackBonus: 8,
                damageDice: '1d6+4',
                damageType: 'piercing',
            },
        ],
        multiattack: 2,
        scaling: {
            ac: '14+slotLevel',
            hp: '50+10*(slotLevel-5)',
            attackBonus: 'spellAttack',
            damage: 'slotLevel',
            attacks: 'floor(slotLevel/2)',
        },
        abilities: [
            {
                id: 'draconic-resistance',
                name: 'Resistance',
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'resistance',
                        damageType,
                        percent: 50,
                    },
                ],
            },
            {
                id: 'breath-weapon',
                name: 'Breath Weapon',
                description:
                    '30-foot cone, Dexterity save for half; the DC is your spell save DC.',
                trigger: { event: 'action' },
                maxTargets: 6,
                limits: { cooldownRounds: 3 },
                save: { ability: 'dexterity', dc: 15 },
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: '2d6',
                        damageType,
                        target: 'eventTarget',
                    },
                ],
            },
        ],
    });

const OBJECT_IMMUNITIES: NonNullable<SummonInlineEffect['abilities']> = [
    {
        id: 'object-immunities',
        name: 'Immunities',
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: 'poison',
                percent: 100,
            },
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: 'psychic',
                percent: 100,
            },
            {
                kind: 'flag',
                flag: 'conditionImmunity',
                conditions: [
                    'charmed',
                    'exhaustion',
                    'frightened',
                    'paralyzed',
                    'poisoned',
                ],
            },
        ],
    },
];

const objectForm = (
    label: string,
    size: SummonInlineEffect['size'],
    hp: number,
    damageDice: string,
    per: 1 | 2 | 3,
    scaling: string
): SummonInlineEffect =>
    unit(`Animated Object (${label})`, size, 15, hp, {
        count: { ability: 'spellcasting', per },
        speed: 30,
        attacks: [
            { name: 'Slam', attackBonus: 0, damageDice, damageType: 'force' },
        ],
        abilities: OBJECT_IMMUNITIES,
        scaling: { attackBonus: 'spellAttack', damage: scaling },
    });

const undeadForm = (
    name: string,
    ac: number,
    hp: number,
    speed: number,
    attacks: NonNullable<SummonInlineEffect['attacks']>,
    abilities: NonNullable<SummonInlineEffect['abilities']> = []
): SummonInlineEffect =>
    unit(name, 'medium', ac, hp, {
        upcastEvery: 1,
        upcastCount: 2,
        speed,
        attacks,
        abilities: [
            {
                id: 'poison-immunity',
                name: 'Poison Immunity',
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'resistance',
                        damageType: 'poison',
                        percent: 100,
                    },
                ],
            },
            ...abilities,
        ],
    });

const insectForm = (
    name: string,
    extra: NonNullable<SummonInlineEffect['attacks']> = []
): SummonInlineEffect =>
    unit(name, 'large', 15, 40, {
        speed: 40,
        attacks: [
            {
                name: 'Poison Jab',
                attackBonus: 8,
                damageDice: '1d6+3',
                damageType: 'piercing',
            },
            ...extra,
        ],
        multiattack: 2,
        scaling: {
            ac: '11+slotLevel',
            hp: '30+10*(slotLevel-4)',
            attackBonus: 'spellAttack',
            damage: 'slotLevel',
            attacks: 'floor(slotLevel/2)',
        },
        abilities: [
            {
                id: 'poison-jab-rider',
                name: 'Poison Jab',
                trigger: {
                    event: 'hit',
                    role: 'attacker',
                    attackKind: 'melee',
                },
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: '1d4',
                        damageType: 'poison',
                        target: 'eventTarget',
                    },
                ],
            },
        ],
    });

const naturalWeapon = (
    name: string,
    damageType: string
): NaturalWeaponEffect => ({
    kind: 'naturalWeapon',
    attack: {
        name,
        attackBonus: 0,
        damageDice: '1d6',
        damageType,
        ability: 'spellcasting',
        magical: true,
    },
    target: 'self',
    duration: rounds(LONG),
});

export const UTILITY_SPELL_OVERRIDES: Record<string, Override> =
    Object.fromEntries(
        Object.entries({
            // teleportation: only the caster moves; carrying others and cross-plane travel are narrative
            'misty-step': effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 30,
                },
                [{ kind: 'teleportSelf', feet: 30 }]
            ),
            'dimension-door': effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 500,
                },
                [{ kind: 'teleportSelf', feet: 500, passenger: true }]
            ),
            teleport: effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 600,
                },
                [{ kind: 'teleportSelf' }, worldTravel(8)]
            ),
            'tree-stride': effects(SELF, [
                {
                    kind: 'grantCast',
                    label: 'Tree Stride',
                    cost: 'movement',
                    moveFeet: 10,
                    duration: rounds(MINUTE),
                    target: 'self',
                    cast: {
                        targeting: {
                            kind: 'template',
                            shape: 'circle',
                            size: 5,
                            side: 'all',
                            maxTargets: 20,
                            exact: true,
                            range: 500,
                        },
                        resolution: AUTO,
                        dice: 0,
                        teleportSelf: true,
                        effects: [
                            {
                                kind: 'mark',
                                markId: 'tree-stride',
                                positive: true,
                                target: 'self',
                                duration: rounds(MINUTE),
                            },
                        ],
                    },
                },
            ]),
            'teleportation-circle': withTravel(
                narrative(
                    'teleportation-circle',
                    'A shimmering portal circle links to a known permanent teleportation circle; the DM moves the party.',
                    LONG
                ),
                20
            ),
            'word-of-recall': withTravel(
                narrative(
                    'word-of-recall',
                    'The caster and up to five willing creatures teleport to the designated sanctuary; the DM removes them from the scene.'
                ),
                5
            ),
            'plane-shift': withTravel(
                narrative(
                    'plane-shift',
                    'The target travels to another plane of existence; the DM resolves the destination.'
                ),
                8
            ),
            gate: withTravel(
                narrative(
                    'gate',
                    'A portal to another plane opens; the DM resolves what comes through.',
                    MINUTE
                ),
                20
            ),
            'transport-via-plants': withTravel(
                narrative(
                    'transport-via-plants',
                    'Creatures step into a large plant and emerge from a known plant on the same plane; the DM moves them.',
                    MINUTE
                ),
                8
            ),
            'wind-walk': effects(area('ally', 10, 30), [
                marker('wind-walk'),
                note(
                    'The caster and allies become cloud-like with a flying speed of 300 feet.'
                ),
                flightOf(300, LONG),
            ]),
            etherealness: effects(SELF, [
                {
                    kind: 'leaveMap',
                    mode: 'ethereal',
                    duration: rounds(LONG),
                },
                marker('etherealness'),
                note(
                    'The caster is on the Ethereal Plane and passes through walls and creatures.'
                ),
            ]),
            'astral-projection': withTravel(
                narrative(
                    'astral-projection',
                    'Astral bodies of the party travel the Astral Plane; the DM resolves the journey.',
                    LONG,
                    area('ally', 8, 5)
                ),
                8
            ),
            'project-image': effects(aimPoint(600), [
                unit('Projected Image', 'medium', 10, 1, { attacks: [] }),
                moveDouble('Move Projected Image', 600, 60),
            ]),
            'instant-summons': utility(SELF, [askDm()]),

            // vitality
            aid: effects(area('ally', 3, 30), [
                { kind: 'maxHpBoost', amount: 5, upcastAmount: 5 },
            ]),
            'raise-dead': raise(1, true),
            resurrection: raise({ percentOf: 'maxHp', value: 100 }, true),
            'true-resurrection': raise(
                { percentOf: 'maxHp', value: 100 },
                false
            ),
            reincarnate: utility(SELF, [askDm()]),
            clone: utility(),
            'create-food-and-water': utility(),
            goodberry: effects(area('ally', 10, 5), [
                {
                    kind: 'grantCast',
                    label: 'Goodberry',
                    cost: 'bonusAction',
                    uses: 1,
                    duration: rounds(LONG),
                    target: 'eventTarget',
                    cast: {
                        targeting: SELF,
                        resolution: AUTO,
                        dice: 0,
                        effects: [{ kind: 'heal', amount: 1 }],
                    },
                },
            ]),
            'heroes-feast': effects(area('ally', 12, 30), [
                { kind: 'maxHpBoost', amount: '2d10' },
                {
                    kind: 'flag',
                    flag: 'conditionImmunity',
                    conditions: ['poisoned', 'frightened'],
                    duration: rounds(LONG),
                },
                resist('poison'),
            ]),
            'spare-the-dying': effects(touch(15), [{ kind: 'stabilize' }]),
            'mass-heal': effects({ kind: 'allAllies' }, [
                { kind: 'heal', amount: 700, pool: true },
                {
                    kind: 'cleanse',
                    conditions: ['blinded', 'deafened', 'poisoned'],
                },
            ]),

            // reactions and dispelling
            counterspell: effects(
                { kind: 'enemy', range: 60 },
                [{ kind: 'interruptCast' }],
                save('constitution')
            ),
            'dispel-magic': effects(area('enemy', 1, 120), [
                {
                    kind: 'cleanse',
                    includeBuffs: true,
                    includeConditions: true,
                },
            ]),
            'remove-curse': effects(touch(), [
                {
                    kind: 'cleanse',
                    spellIds: ['srd-2024_bestow-curse', 'srd-2024_hex'],
                },
            ]),
            'dispel-evil-and-good': effects(SELF, [
                {
                    kind: 'flag',
                    flag: 'disadvantageForAttackers',
                    vsCreatureTypes: DISPEL_TYPES,
                    duration: rounds(MINUTE),
                },
                {
                    kind: 'grantCast',
                    label: 'Break Enchantment',
                    cost: 'action',
                    duration: rounds(MINUTE),
                    cast: {
                        targeting: { kind: 'ally', range: 5 },
                        resolution: AUTO,
                        dice: 0,
                        effects: [
                            {
                                kind: 'cleanse',
                                conditions: ['charmed', 'frightened'],
                            },
                            { kind: 'breakConcentration', target: 'self' },
                        ],
                    },
                },
                {
                    kind: 'grantCast',
                    label: 'Dismissal',
                    cost: 'action',
                    duration: rounds(MINUTE),
                    cast: {
                        targeting: {
                            kind: 'enemy',
                            range: 5,
                            filter: { creatureTypes: DISPEL_TYPES },
                        },
                        resolution: save('charisma'),
                        dice: 0,
                        effects: [
                            {
                                kind: 'leaveMap',
                                mode: 'banish',
                                duration: rounds(ROUNDS_PER_DAY),
                            },
                            { kind: 'breakConcentration', target: 'self' },
                        ],
                    },
                },
            ]),
            'globe-of-invulnerability': effects(
                { kind: 'area', side: 'ally', maxTargets: 20, range: 10 },
                [
                    {
                        kind: 'flag',
                        flag: 'spellImmunity',
                        maxLevel: 5,
                        upcastLevel: true,
                        duration: rounds(MINUTE),
                    },
                    marker('globe-of-invulnerability', MINUTE),
                ]
            ),
            'antilife-shell': effects(
                {
                    kind: 'template',
                    shape: 'emanation',
                    size: 10,
                    side: 'all',
                    maxTargets: 20,
                    zone: {
                        rounds: LONG,
                        side: 'all',
                        barrier: { blocks: 'both', who: 'enemies' },
                    },
                },
                [
                    note(
                        'The barrier stays where it was cast and bars the caster’s enemies; Constructs and Undead and reaching attacks across it are not modelled.'
                    ),
                ]
            ),
            'magic-circle': effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 10,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 10,
                    zone: {
                        rounds: LONG,
                        side: 'all',
                        blocksTeleport: {
                            dir: 'in',
                            save: 'charisma',
                            who: {
                                tags: [
                                    'celestial',
                                    'elemental',
                                    'fey',
                                    'fiend',
                                    'undead',
                                ],
                            },
                        },
                        barrier: {
                            blocks: 'enter',
                            who: {
                                tags: [
                                    'celestial',
                                    'elemental',
                                    'fey',
                                    'fiend',
                                    'undead',
                                ],
                            },
                        },
                    },
                },
                [
                    note(
                        'Celestials, Elementals, Fey, Fiends and Undead cannot willingly enter; their attack disadvantage and the charm and fear ward are not modelled.'
                    ),
                ]
            ),
            forbiddance: effects(
                {
                    kind: 'template',
                    shape: 'cube',
                    size: 200,
                    side: 'all',
                    maxTargets: 20,
                    range: 5,
                    zone: {
                        rounds: ROUNDS_PER_DAY,
                        label: 'Forbiddance',
                        side: 'all',
                        blocksTeleport: { dir: 'in' },
                        onEnter: FORBIDDANCE_BURN,
                        onTurnEnd: FORBIDDANCE_BURN,
                    },
                },
                []
            ),
            hallow: effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 60,
                    side: 'all',
                    maxTargets: 20,
                    range: 5,
                    zone: {
                        rounds: LONG,
                        label: 'Hallowed Ground',
                        side: 'all',
                        blocksTeleport: {
                            dir: 'both',
                            who: {
                                tags: [
                                    'celestial',
                                    'elemental',
                                    'fey',
                                    'fiend',
                                    'undead',
                                ],
                            },
                        },
                        barrier: {
                            blocks: 'enter',
                            who: {
                                tags: [
                                    'celestial',
                                    'elemental',
                                    'fey',
                                    'fiend',
                                    'undead',
                                ],
                            },
                        },
                    },
                },
                []
            ),
            'time-stop': effects(SELF, [
                { kind: 'grantAction', extraActions: 2, refreshAction: true },
                note('The caster takes extra turns while others are frozen.'),
            ]),

            // summons: stat blocks follow the SRD creature the spell conjures (count capped at 4)
            'find-familiar': effects(SELF, [
                unit('Familiar', 'tiny', 12, 1, { speed: 30 }),
            ]),
            'find-steed': effects(SELF, [
                unit('Otherworldly Steed', 'large', 12, 25, {
                    speed: 60,
                    attacks: [
                        {
                            name: 'Otherworldly Slam',
                            attackBonus: 6,
                            damageDice: '1d8+2',
                            damageType: 'radiant',
                        },
                    ],
                }),
            ]),
            'animate-dead': effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [
                        undeadForm('Skeleton', 14, 13, 30, [
                            {
                                name: 'Shortsword',
                                attackBonus: 5,
                                damageDice: '1d6+3',
                                damageType: 'piercing',
                            },
                            {
                                name: 'Shortbow',
                                attackBonus: 5,
                                damageDice: '1d6+3',
                                damageType: 'piercing',
                                range: '80 ft',
                            },
                        ]),
                        undeadForm(
                            'Zombie',
                            8,
                            15,
                            20,
                            [
                                {
                                    name: 'Slam',
                                    attackBonus: 3,
                                    damageDice: '1d8+1',
                                    damageType: 'bludgeoning',
                                },
                            ],
                            [
                                {
                                    id: 'undead-fortitude',
                                    name: 'Undead Fortitude',
                                    description:
                                        'At 0 HP: Constitution save (DC 5 + damage) unless the damage is radiant or a critical hit; on success it drops to 1 HP instead.',
                                    trigger: { event: 'passive' },
                                    effects: [
                                        {
                                            kind: 'note',
                                            text: 'Undead Fortitude',
                                        },
                                    ],
                                },
                            ]
                        ),
                    ],
                },
                note(
                    'Skeleton from bones or Zombie from a corpse; the caster commands it for 24 hours.'
                ),
            ]),
            'create-undead': effects(SELF, [
                unit('Ghoul', 'medium', 12, 22, {
                    count: 3,
                    speed: 30,
                    attacks: [
                        {
                            name: 'Claws',
                            attackBonus: 4,
                            damageDice: '2d4+2',
                            damageType: 'slashing',
                        },
                    ],
                }),
            ]),
            'animate-objects': effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [
                        objectForm(
                            'Medium or smaller',
                            'medium',
                            10,
                            '1d4+3',
                            1,
                            'floor(2.5*(slotLevel-5))'
                        ),
                        objectForm(
                            'Large',
                            'large',
                            20,
                            '2d6+3',
                            2,
                            'spell_mod + floor(3.5*(slotLevel-5))'
                        ),
                        objectForm(
                            'Huge',
                            'huge',
                            40,
                            '2d12+3',
                            3,
                            'spell_mod + floor(6.5*(slotLevel-5))'
                        ),
                    ],
                },
                note(
                    'One object size per cast: the count is the spellcasting modifier divided by the size weight (1 / 2 / 3, minimum one).'
                ),
            ]),
            'arcane-hand': effects(SELF, [
                unit('Arcane Hand', 'large', 18, 40, {
                    speed: 60,
                    duration: rounds(MINUTE),
                    attacks: [
                        {
                            name: 'Clenched Fist',
                            attackBonus: 8,
                            damageDice: '4d8',
                            damageType: 'force',
                        },
                    ],
                }),
            ]),
            'conjure-minor-elementals': effects(SELF, [
                {
                    kind: 'anchoredZone',
                    radiusFeet: 15,
                    side: 'enemies',
                    excludeBearer: true,
                    onEnter: {
                        effects: [
                            {
                                kind: 'mark',
                                markId: 'cme',
                                duration: rounds(1),
                            },
                        ],
                    },
                    onTurnStart: {
                        effects: [
                            {
                                kind: 'mark',
                                markId: 'cme',
                                duration: rounds(1),
                            },
                        ],
                    },
                    duration: rounds(LONG),
                },
                {
                    kind: 'damageBonus',
                    filter: { kind: 'all' },
                    roll: '+2d8',
                    perMark: 'cme',
                    target: 'self',
                    duration: rounds(LONG),
                },
            ]),
            'giant-insect': effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [
                        insectForm('Giant Centipede'),
                        insectForm('Giant Spider', [
                            {
                                name: 'Web Bolt',
                                attackBonus: 8,
                                damageDice: '1d10+3',
                                damageType: 'bludgeoning',
                                range: '60 ft',
                            },
                        ]),
                        insectForm('Giant Wasp'),
                    ],
                },
            ]),
            'phantom-steed': utility(SELF, [sheet(1, 'hour')]),
            'planar-ally': utility(SELF, [askDm()]),
            'summon-dragon': effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: DRACONIC_TYPES.map(draconicSpirit),
                },
            ]),
            'unseen-servant': effects(SELF, [
                unit('Unseen Servant', 'medium', 10, 1, {
                    speed: 15,
                    duration: rounds(LONG),
                }),
            ]),
            'floating-disk': effects(SELF, [
                unit('Floating Disk', 'medium', 10, null, {
                    speed: 30,
                    duration: rounds(LONG),
                }),
            ]),
            'mage-hand': effects(SELF, [
                unit('Spectral Hand', 'tiny', 10, null, {
                    speed: 30,
                    duration: rounds(MINUTE),
                }),
            ]),
            'guardian-of-faith': effects(SELF, [
                unit('Guardian of Faith', 'large', 10, null, {
                    aura: {
                        radiusFeet: 10,
                        side: 'enemies',
                        onEnter: guardianStrike,
                        onTurnStart: guardianStrike,
                    },
                }),
            ]),
            simulacrum: effects(SELF, [
                unit('Simulacrum', 'medium', 15, 40, { speed: 30 }),
                note(
                    'A duplicate with half the creature hit points; the DM sets its stats and abilities.'
                ),
            ]),
            awaken: utility(),
            'planar-binding': effects(
                {
                    kind: 'enemy',
                    range: 60,
                    filter: {
                        creatureTypes: [
                            'celestial',
                            'elemental',
                            'fey',
                            'fiend',
                        ],
                    },
                },
                [{ kind: 'charm', duration: rounds(14400) }],
                save('charisma')
            ),
            'rope-trick': utility(SELF, [sheet(1, 'hour'), askDm()]),

            // transformations: the target keeps its HP, takes the form stat block and gains its HP as temporary HP
            polymorph: hostileSave({ kind: 'enemy', range: 60 }, 'wisdom', [
                {
                    kind: 'transform',
                    pick: { creatureType: 'beast', maxCr: 'targetLevel' },
                    hpMode: 'tempHp',
                    revertAtZero: true,
                    duration: rounds(LONG),
                },
            ]),
            'true-polymorph': hostileSave(
                { kind: 'enemy', range: 30 },
                'wisdom',
                [
                    {
                        kind: 'transform',
                        pick: { maxCr: 'targetLevel' },
                        hpMode: 'tempHp',
                        revertAtZero: true,
                        duration: rounds(LONG),
                    },
                    note(
                        'Creature into creature only; turning objects into creatures or creatures into objects is resolved by the DM.'
                    ),
                ]
            ),
            'alter-self': effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [
                        {
                            kind: 'grantAbility',
                            ability: {
                                id: 'aquatic-adaptation',
                                name: 'Aquatic Adaptation',
                                description:
                                    'You can breathe underwater and have a Swim Speed equal to your Speed.',
                                trigger: { event: 'passive' },
                                effects: [
                                    {
                                        kind: 'note',
                                        text: 'Aquatic Adaptation',
                                    },
                                    { kind: 'movementMode', mode: 'swim' },
                                ],
                            },
                            target: 'self',
                            duration: rounds(LONG),
                        },
                        naturalWeapon('Claws', 'slashing'),
                        naturalWeapon('Fangs', 'piercing'),
                        naturalWeapon('Horns', 'piercing'),
                        naturalWeapon('Hooves', 'bludgeoning'),
                        note(
                            'Change Appearance: the caster decides how the body looks; no statistics change.'
                        ),
                    ],
                },
            ]),
            'animal-shapes': effects(area('ally', 10, 30), [
                {
                    kind: 'transform',
                    pick: { creatureType: 'beast', maxCr: 4 },
                    perTarget: true,
                    hpMode: 'tempHp',
                    revertAtZero: true,
                    duration: rounds(LONG),
                },
            ]),
            shapechange: effects(SELF, [
                {
                    kind: 'transform',
                    pick: { maxCr: 'casterLevel' },
                    hpMode: 'tempHp',
                    revertAtZero: true,
                    duration: rounds(LONG),
                },
                note('The form cannot be a Construct or an Undead.'),
            ]),
            'gaseous-form': effects(touch(), [
                resist('slashing'),
                resist('piercing'),
                resist('bludgeoning'),
                { kind: 'flag', flag: 'passesWalls', duration: rounds(LONG) },
                marker('gaseous-form'),
            ]),

            // buffs
            darkvision: effects(touch(), [
                {
                    kind: 'flag',
                    flag: 'sense',
                    sense: 'darkvision',
                    range: 150,
                    duration: rounds(LONG),
                },
            ]),
            'true-seeing': effects(touch(), [
                {
                    kind: 'flag',
                    flag: 'sense',
                    sense: 'truesight',
                    range: 120,
                    duration: rounds(LONG),
                },
            ]),
            'see-invisibility': effects(SELF, [
                {
                    kind: 'flag',
                    flag: 'sense',
                    sense: 'seeInvisible',
                    range: 1000,
                    duration: rounds(HOUR),
                },
            ]),
            'spider-climb': effects(touch(), [
                marker('spider-climb', LONG),
                note(
                    'The target climbs walls and ceilings with a climbing speed equal to its walking speed.'
                ),
                {
                    kind: 'movementMode',
                    mode: 'climb',
                    duration: rounds(LONG),
                },
            ]),
            levitate: effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 1,
                    exact: true,
                    range: 60,
                },
                [
                    marker('levitate', LONG),
                    note('The target floats up to 20 feet above the ground.'),
                    {
                        kind: 'movementMode',
                        mode: 'hover',
                        duration: rounds(LONG),
                    },
                    {
                        kind: 'movementMode',
                        mode: 'climb',
                        duration: rounds(LONG),
                    },
                    cond('immobilized', LONG),
                ],
                {
                    kind: 'save',
                    ability: 'constitution',
                    onSuccess: 'none',
                    saveModeIf: [
                        {
                            if: {
                                type: 'not',
                                condition: { type: 'actorIsEnemy' },
                            },
                            mode: 'autoFail',
                        },
                    ],
                }
            ),
            jump: effects(touch(), [
                marker('jump', MINUTE),
                {
                    kind: 'modifyStat',
                    stat: 'speed',
                    flat: 20,
                    duration: rounds(MINUTE),
                },
            ]),
            'feather-fall': effects(area('ally', 5, 60), [
                {
                    kind: 'flag',
                    flag: 'noFallDamage',
                    duration: rounds(10),
                },
            ]),
            'water-walk': utility(area('ally', 10, 30), [sheet(1, 'hour')]),
            'water-breathing': utility(area('ally', 10, 30), [
                sheet(24, 'hour'),
            ]),
            'death-ward': effects(touch(), [
                {
                    kind: 'grantAbility',
                    target: 'targets',
                    duration: rounds(LONG),
                    consumeOnUse: true,
                    ability: {
                        id: 'death-ward',
                        name: 'Death Ward',
                        trigger: { event: 'lethalDamage' },
                        effects: [{ kind: 'heal', amount: 1, revive: true }],
                    },
                },
            ]),
            nondetection: effects(touch(), [
                divinationWard(8 * HOUR),
                note('DM: the target is also hidden from scrying sensors.'),
            ]),
            glibness: effects(SELF, [
                {
                    kind: 'grantAbility',
                    target: 'self',
                    duration: rounds(LONG),
                    ability: {
                        id: 'glibness-floor',
                        name: 'Glibness',
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'rollModifier',
                                roll: 'check',
                                mode: 'floor',
                                min: 15,
                                checkAbility: 'charisma',
                            } as unknown as NonRandomEffect,
                        ],
                    },
                },
                note('Truth-detecting magic reports the caster as truthful.'),
            ]),
            'true-strike': effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [true, false].map(
                        (radiant): ChooseOneOption => ({
                            kind: 'weaponOverride',
                            target: 'self',
                            appliesTo: 'all',
                            ability: 'spellcasting',
                            ...(radiant && { damageType: 'radiant' }),
                            extraDice: ['', '1d6', '2d6', '3d6'],
                            extraDamageType: 'radiant',
                            consumeOnUse: true,
                            duration: rounds(1),
                        })
                    ),
                },
            ]),
            shillelagh: effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [true, false].map(
                        (force): ChooseOneOption => ({
                            kind: 'weaponOverride',
                            target: 'self',
                            appliesTo: 'melee',
                            ability: 'spellcasting',
                            die: ['1d8', '1d10', '1d12', '2d6'],
                            ...(force && { damageType: 'force' }),
                            magical: true,
                            duration: rounds(MINUTE),
                        })
                    ),
                },
            ]),
            enthrall: utility(),
            'calm-emotions': hostileSave(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 20,
                    side: 'all',
                    maxTargets: 20,
                    range: 60,
                },
                'charisma',
                [cond('no_damage_dealt', MINUTE)]
            ),
            sanctuary: effects(touch(30), [
                {
                    kind: 'flag',
                    flag: 'disadvantageForAttackers',
                    duration: rounds(MINUTE),
                },
                marker('sanctuary', MINUTE),
                ...endsOnOwnAction(MINUTE, true),
            ]),
            seeming: utility(area('ally', 10, 30), [sheet(8, 'hour')]),
            'dragons-breath': effects(touch(), [
                {
                    kind: 'chooseOne',
                    options: DRACONIC_TYPES.map(
                        (damageType): ChooseOneOption => ({
                            kind: 'grantCast',
                            label: `Dragon's Breath (${damageType})`,
                            cost: 'action',
                            duration: rounds(MINUTE),
                            target: 'eventTarget',
                            cast: {
                                targeting: {
                                    kind: 'template',
                                    shape: 'cone',
                                    size: 15,
                                    side: 'all',
                                    maxTargets: 20,
                                    range: 5,
                                },
                                resolution: save('dexterity', 'half'),
                                dice: 3,
                                dieSides: 6,
                                upcastDice: 1,
                                effects: [breath(damageType)],
                            },
                        })
                    ),
                },
            ]),
            // control and terrain
            forcecage: effects(
                {
                    kind: 'template',
                    shape: 'cube',
                    size: 20,
                    side: 'all',
                    maxTargets: 20,
                    range: 100,
                    zone: {
                        rounds: LONG,
                        side: 'all',
                        barrier: { blocks: 'both', who: 'all' },
                        blocksTeleport: { dir: 'out', save: 'charisma' },
                    },
                },
                [
                    note(
                        'Leaving the cage by teleportation or planar travel needs a Charisma save, which the engine rolls for teleports; the DM resolves the rest.'
                    ),
                ]
            ),
            'resilient-sphere': hostileSave(
                {
                    kind: 'enemy',
                    range: 30,
                    filter: { sizes: { max: 'large' } },
                },
                'dexterity',
                [
                    cond('no_hostile_spells', MINUTE),
                    {
                        kind: 'modifyStat',
                        stat: 'speed',
                        percent: -50,
                        duration: rounds(MINUTE),
                    },
                    {
                        kind: 'flag',
                        flag: 'resistance',
                        damageType: 'all',
                        percent: 100,
                        duration: rounds(MINUTE),
                    },
                    {
                        kind: 'flag',
                        flag: 'spellImmunity',
                        duration: rounds(MINUTE),
                    },
                ]
            ),
            'reverse-gravity': {
                ...hostileSave(
                    {
                        kind: 'template',
                        shape: 'circle',
                        size: 50,
                        side: 'all',
                        maxTargets: 20,
                        range: 100,
                    },
                    'dexterity',
                    [
                        {
                            kind: 'inputDice',
                            label: 'Fall height, tens of feet (sky: 10)',
                            max: 10,
                        },
                        {
                            kind: 'chooseOne',
                            options: [
                                {
                                    kind: 'dealDamage',
                                    amount: { spellRoll: 100 },
                                    damageType: 'bludgeoning',
                                    fall: true,
                                },
                                note(
                                    'Open sky: no ceiling to hit, the creatures just float up.'
                                ),
                            ],
                        },
                        cond('immobilized', MINUTE),
                        {
                            kind: 'grantAbility',
                            target: 'targets',
                            duration: rounds(MINUTE),
                            ability: {
                                id: 'gravity-returns',
                                name: 'Gravity returns',
                                trigger: { event: 'effectExpired' },
                                effects: [
                                    {
                                        kind: 'dealDamage',
                                        amount: { spellRoll: 100 },
                                        damageType: 'bludgeoning',
                                        fall: true,
                                    },
                                ],
                            },
                        },
                    ]
                ),
                dice: 1,
                dieSides: 6 as const,
                fixedDice: true,
            },
            silence: effects(
                sphereZone(20, 120, {
                    rounds: LONG,
                    label: 'Silence',
                    side: 'all',
                    onEnter: noCasting,
                    onTurnStart: noCasting,
                }),
                []
            ),
            'wall-of-stone': effects(
                {
                    kind: 'template',
                    shape: 'line',
                    size: 100,
                    side: 'enemy',
                    maxTargets: 1,
                    range: 120,
                },
                [
                    {
                        kind: 'createTerrain',
                        terrain: 'wall',
                        shape: 'cell',
                        cells: 20,
                        rounds: LONG,
                        segment: {
                            feet: 10,
                            ac: 15,
                            hp: { formula: '180' },
                            immune: ['poison', 'psychic'],
                        },
                    },
                ]
            ),
            'move-earth': utility(aimPoint(120), [askDm()]),
            'plant-growth': effects(
                sphereZone(100, 150, {
                    rounds: LONG,
                    label: 'Overgrowth',
                    terrain: ['difficult'],
                    side: 'all',
                }),
                []
            ),
            daylight: effects(
                sphereZone(60, 60, {
                    rounds: LONG,
                    label: 'Daylight',
                    light: 'bright',
                    side: 'all',
                }),
                []
            ),
            'stone-shape': utility(touch(), [askDm()]),
            'control-water': effects(
                {
                    kind: 'template',
                    shape: 'cube',
                    size: 100,
                    side: 'all',
                    maxTargets: 20,
                    range: 300,
                    zone: {
                        rounds: LONG,
                        label: 'Control Water',
                        terrain: ['difficult'],
                        side: 'all',
                    },
                },
                []
            ),
            'control-weather': utility(SELF, [
                {
                    kind: 'chooseOne',
                    options: WEATHERS.map((weather) => ({
                        kind: 'setWeather' as const,
                        weather,
                    })),
                },
                sheet(8, 'hour'),
            ]),
            'create-or-destroy-water': utility(aimPoint(30), [
                {
                    kind: 'chooseOne',
                    options: [
                        { kind: 'setWeather', weather: 'rain' },
                        {
                            kind: 'disperseZones',
                            tag: 'gas',
                            radiusFeet: 15,
                            at: 'aim',
                        },
                        note(
                            'Fills or empties containers with up to 10 gallons of water; the DM resolves it.'
                        ),
                    ],
                },
            ]),
            creation: utility(SELF, [askDm()]),
            fabricate: utility(SELF, [askDm()]),
            'continual-flame': effects(touch(), [
                {
                    kind: 'emitLight',
                    bright: 20,
                    dim: 20,
                    duration: rounds(ROUNDS_PER_DAY),
                },
            ]),
            light: effects(touch(), [
                {
                    kind: 'emitLight',
                    bright: 20,
                    dim: 20,
                    duration: rounds(HOUR),
                },
            ]),
            'dancing-lights': effects(
                sphereZone(10, 120, {
                    rounds: MINUTE,
                    label: 'Dancing Lights',
                    light: 'dim',
                    side: 'all',
                    move: { feet: 60, by: 'bonusAction' },
                }),
                []
            ),

            // detection, divination and utility
            alarm: effects(
                {
                    kind: 'template',
                    shape: 'cube',
                    size: 20,
                    side: 'all',
                    maxTargets: 20,
                    range: 30,
                    zone: {
                        rounds: LONG,
                        side: 'enemies',
                        hidden: true,
                        onEnter: {
                            effects: [
                                {
                                    kind: 'note',
                                    text: 'The alarm sounds: a creature entered the warded area.',
                                },
                            ],
                        },
                    },
                },
                [
                    note(
                        'The caster is alerted when a creature enters the warded area.'
                    ),
                ]
            ),
            'animal-messenger': utility(),
            'arcane-eye': utility(aimPoint(30), [
                {
                    kind: 'remoteSensor',
                    radiusFeet: 30,
                    rounds: HOUR,
                    at: 'aim',
                    move: { feet: 30, by: 'bonusAction' },
                },
                ...askAndSheet(1, 'hour'),
            ]),
            'arcane-lock': utility(touch(), [askDm()]),
            'arcanists-magic-aura': effects(touch(), [
                {
                    kind: 'chooseOne',
                    options: [
                        ...MASK_TYPES.map(
                            (type): ChooseOneOption => ({
                                kind: 'flag',
                                flag: 'creatureTypeAs',
                                type,
                                duration: rounds(ROUNDS_PER_DAY),
                            })
                        ),
                        {
                            kind: 'note',
                            text: 'False Aura: the object shows the aura the caster picks to detection magic.',
                        },
                    ],
                },
            ]),
            augury: utility(SELF, [askDm()]),
            clairvoyance: utility(aimPoint(600), [
                { kind: 'remoteSensor', rounds: TEN_MINUTES, at: 'aim' },
                ...askAndSheet(10, 'minute'),
            ]),
            commune: utility(SELF, [askDm()]),
            // no battle rest event: the day-long incapacity stands for "until a long rest"
            'contact-other-plane': effects(
                SELF,
                [
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'psychic',
                    },
                    {
                        kind: 'applyCondition',
                        condition: 'incapacitated',
                        duration: rounds(ROUNDS_PER_DAY),
                    },
                    note(
                        'On a successful save the caster may ask the entity up to five questions; the DM answers.'
                    ),
                ],
                {
                    kind: 'save',
                    ability: 'intelligence',
                    dc: 15,
                    onSuccess: 'none',
                }
            ),
            'commune-with-nature': utility(SELF, [askDm()]),
            'comprehend-languages': utility(SELF, [sheet(1, 'hour')]),
            contingency: utility(SELF, [sheet(10, 'day'), askDm()]),
            demiplane: withTravel(
                narrative(
                    'demiplane',
                    'A door opens to an extradimensional room.',
                    LONG
                ),
                8
            ),
            'detect-evil-and-good': utility(SELF, [
                sheet(10, 'minute'),
                askDm(),
            ]),
            'detect-magic': utility(SELF, [sheet(10, 'minute'), askDm()]),
            'detect-poison-and-disease': utility(SELF, [
                sheet(10, 'minute'),
                askDm(),
            ]),
            'detect-thoughts': utility(SELF, [sheet(1, 'minute'), askDm()]),
            'disguise-self': utility(SELF, [sheet(1, 'hour')]),
            divination: utility(SELF, [askDm()]),
            druidcraft: utility(),
            elementalism: utility(),
            'find-the-path': utility(SELF, [sheet(1, 'day'), askDm()]),
            'find-traps': utility(SELF, [askDm()]),
            // explosive-rune glyph: the first creature to step on it takes the blast alone (5d8 fire, scaled by slot); the 20-ft burst and stored spells are not modelled
            'glyph-of-warding': effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 5,
                    zone: {
                        side: 'all',
                        hidden: true,
                        consumeOnFire: true,
                        onEnter: {
                            save: { ability: 'dexterity' },
                            saveHalf: true,
                            upcastDice: 1,
                            effects: [
                                {
                                    kind: 'dealDamage',
                                    amount: '5d8',
                                    damageType: 'fire',
                                },
                            ],
                        },
                    },
                },
                [
                    note(
                        'The glyph is an explosive rune that fires once on the first creature to enter it; stored spells stay manual.'
                    ),
                ]
            ),
            'guards-and-wards': utility(SELF, [sheet(24, 'hour'), askDm()]),
            dream: utility({ kind: 'enemy', range: 600 }, [
                sheet(1, 'day', [{ kind: 'flag', flag: 'noRestBenefit' }]),
                askDm(),
                note(
                    'A Wisdom save (confirmed by the DM) decides it: on a failure the target gets no benefit from its rest and takes 3d6 psychic damage on waking.'
                ),
            ]),
            'hallucinatory-terrain': utility(SELF, [sheet(1, 'day'), askDm()]),
            identify: utility(SELF, [askDm()]),
            'illusory-script': narrative(
                'illusory-script',
                'Writing is readable only by chosen creatures.',
                LONG
            ),
            knock: utility(SELF, [askDm()]),
            'legend-lore': utility(SELF, [askDm()]),
            'locate-animals-or-plants': utility(SELF, [askDm()]),
            'locate-creature': utility(SELF, [sheet(1, 'hour'), askDm()]),
            'locate-object': utility(SELF, [sheet(10, 'minute'), askDm()]),
            'magic-jar': effects(SELF, [
                {
                    kind: 'applyCondition',
                    condition: 'incapacitated',
                    duration: rounds(LONG),
                },
                {
                    kind: 'grantCast',
                    label: 'Possess',
                    cost: 'action',
                    duration: rounds(LONG),
                    cast: {
                        targeting: {
                            kind: 'enemy',
                            range: 100,
                            filter: { creatureTypes: ['humanoid'] },
                        },
                        resolution: save('charisma'),
                        dice: 0,
                        effects: [
                            {
                                kind: 'charm',
                                duration: rounds(LONG),
                                affectsHeroes: true,
                            },
                        ],
                    },
                },
            ]),
            'magic-mouth': utility(),
            'magnificent-mansion': utility(SELF, [sheet(24, 'hour'), askDm()]),
            'major-image': effects(
                cubeZone(20, 120, {
                    rounds: TEN_MINUTES,
                    label: 'Major Image',
                    side: 'all',
                    terrain: ['blocksSight'],
                    illusion: STUDY_ILLUSION,
                    move: { feet: 120, by: 'action' },
                }),
                []
            ),
            'silent-image': effects(
                cubeZone(15, 60, {
                    rounds: TEN_MINUTES,
                    label: 'Silent Image',
                    side: 'all',
                    terrain: ['blocksSight'],
                    illusion: STUDY_ILLUSION,
                    move: { feet: 60, by: 'action' },
                }),
                []
            ),
            'minor-illusion': effects(
                cubeZone(5, 30, {
                    rounds: MINUTE,
                    label: 'Minor Illusion',
                    terrain: ['blocksSight'],
                    illusion: STUDY_ILLUSION,
                    side: 'all',
                }),
                []
            ),
            mending: utility(),
            message: utility(),
            'mirage-arcane': utility(SELF, [sheet(10, 'day'), askDm()]),
            mislead: effects(SELF, [
                {
                    kind: 'applyCondition',
                    condition: 'invisible',
                    duration: rounds(HOUR),
                },
                unit('Illusory Double', 'medium', 10, null, {
                    duration: rounds(HOUR),
                }),
                moveDouble('Move Illusory Double', 120, 60),
                ...endsOnOwnAction(HOUR, true),
            ]),
            passwall: utility(SELF, [sheet(1, 'hour'), askDm()]),
            prestidigitation: utility(),
            'private-sanctum': effects(
                {
                    kind: 'template',
                    shape: 'cube',
                    size: 30,
                    side: 'all',
                    maxTargets: 20,
                    range: 120,
                    zone: {
                        rounds: ROUNDS_PER_DAY,
                        label: 'Private Sanctum',
                        side: 'all',
                        terrain: ['blocksSight'],
                        blocksTeleport: { dir: 'both' },
                    },
                },
                [
                    note(
                        'The sanctum is sized 30 ft; sound, divination and planar travel properties stay with the DM.'
                    ),
                ]
            ),
            'programmed-illusion': effects(
                cubeZone(30, 120, {
                    rounds: ROUNDS_PER_DAY,
                    label: 'Programmed Illusion',
                    hidden: true,
                    revealOnTrigger: true,
                    illusion: STUDY_ILLUSION,
                    side: 'all',
                    onEnter: {
                        effects: [
                            note('The programmed illusion springs into being.'),
                        ],
                    },
                }),
                []
            ),
            'purify-food-and-drink': utility(),
            scrying: utility(SELF, [askDm(), sheet(10, 'minute')]),
            'secret-chest': utility(SELF, [askDm()]),
            sending: narrative(
                'sending',
                'A message of up to 25 words reaches a known creature, which can reply.'
            ),
            sequester: narrative(
                'sequester',
                'The target becomes invisible and undetectable by divination.',
                LONG,
                touch()
            ),
            'speak-with-animals': utility(),
            'speak-with-dead': utility(),
            'speak-with-plants': effects(
                {
                    kind: 'template',
                    shape: 'emanation',
                    size: 30,
                    side: 'all',
                    maxTargets: 20,
                    zone: { rounds: 100, terrain: ['difficult'], side: 'all' },
                },
                []
            ),
            'telepathic-bond': narrative(
                'telepathic-bond',
                'Willing creatures communicate telepathically at any distance on the same plane.',
                LONG,
                area('ally', 8, 30)
            ),
            thaumaturgy: utility(SELF, [
                {
                    kind: 'chooseOne',
                    options: [
                        {
                            kind: 'flag',
                            flag: 'checkAdvantage',
                            skills: ['intimidation'],
                            duration: rounds(MINUTE),
                        },
                        note(
                            'Minor wonder: eyes, flames, door, sound or tremors.'
                        ),
                    ],
                },
            ]),
            tongues: utility(touch(), [sheet(1, 'hour')]),
            'gentle-repose': utility(touch(), [sheet(10, 'day')]),
            'meld-into-stone': utility(SELF, [sheet(8, 'hour')]),
            'tiny-hut': effects(
                {
                    kind: 'template',
                    shape: 'emanation',
                    size: 10,
                    side: 'all',
                    maxTargets: 20,
                    zone: {
                        rounds: LONG,
                        side: 'all',
                        barrier: { blocks: 'both', who: 'enemies' },
                        blocksSpells: { maxLevel: 3 },
                    },
                },
                [
                    note(
                        'The hut bars the caster’s enemies and shuts out spells of level 3 or lower; weather and opacity are not modelled.'
                    ),
                ]
            ),
            // Death symbol only: the first creature to step on it takes the necrotic burst alone; the 60-ft sphere and the other five symbols stay manual
            symbol: effects(
                {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'all',
                    maxTargets: 20,
                    exact: true,
                    range: 5,
                    zone: {
                        side: 'all',
                        hidden: true,
                        consumeOnFire: true,
                        onEnter: {
                            save: { ability: 'constitution' },
                            saveHalf: true,
                            effects: [
                                {
                                    kind: 'dealDamage',
                                    amount: '10d10',
                                    damageType: 'necrotic',
                                },
                            ],
                        },
                    },
                },
                [
                    note(
                        'The symbol bears Death and fires once on the first creature to enter it; other symbols and the wide burst stay manual.'
                    ),
                ]
            ),
            'zone-of-truth': utility(SELF, [sheet(10, 'minute'), askDm()]),
            wish: effects(SELF, [
                {
                    kind: 'chooseOne',
                    options: [
                        {
                            kind: 'note',
                            text: 'Spell Duplication: cast any spell of level 8 or lower without a slot or components (pick it below).',
                        },
                        {
                            kind: 'heal',
                            amount: { percentOf: 'maxHp', value: 100 },
                            target: 'self',
                        },
                    ],
                },
                {
                    kind: 'grantSpell',
                    maxLevel: 8,
                    onOption: 0,
                    duration: rounds(1),
                },
                note(
                    'Beyond these stock wishes the DM adjudicates what the wish does.'
                ),
            ]),
        }).map(([slug, override]) => [`srd-2024_${slug}`, override])
    );
