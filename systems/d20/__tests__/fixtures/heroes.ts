import { armorStatsColumns } from '@/lib/utils/artifacts/armor-stats';
import { parseRules } from '@/lib/utils/rules/schema';
import {
    alert,
    archery,
    elf,
    grappler,
    note,
    sorcerer,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { FeatData } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';

const byId = <T extends { id: string }>(rows: T[]) =>
    Object.fromEntries(rows.map((r) => [r.id, r]));

const column = (
    key: string,
    at: (level: number) => string,
    pool?: { rest: 'short' | 'long'; regain?: number }
) => ({
    key,
    label: key,
    values: Array.from({ length: 20 }, (_, i) => at(i + 1)),
    ...(pool && { pool }),
});

const cls = (over: Partial<GameClassData> & { id: string }): GameClassData => ({
    name: over.id,
    icon: null,
    color: null,
    hitDie: 8,
    savingThrows: [],
    proficiencies: { armor: [], weapons: ['Simple weapons'], tools: [] },
    skillChoices: { count: 0, from: [] },
    caster: 'none',
    spellcastingAbility: null,
    features: [],
    subclassLevel: 3,
    subclasses: [],
    columns: [],
    ...over,
});

const fighter = cls({
    id: 'cls-fighter',
    name: 'Fighter',
    hitDie: 10,
    savingThrows: ['strength', 'constitution'],
    proficiencies: {
        armor: ['Light, Medium, and Heavy armor and Shields'],
        weapons: ['Simple and Martial weapons'],
        tools: [],
    },
    columns: [
        column('second-wind', (l) => (l < 4 ? '2' : '3'), {
            rest: 'long',
            regain: 1,
        }),
    ],
    features: [
        {
            level: 1,
            abilities: [
                {
                    id: 'second-wind',
                    name: 'Second Wind',
                    trigger: { event: 'bonusAction' },
                    limits: { pool: { key: 'second-wind', cost: 1 } },
                    effects: [
                        {
                            kind: 'heal',
                            amount: { formula: 'class_level + 5' },
                        },
                    ],
                },
            ],
            choices: [
                {
                    id: 'fighting-style',
                    label: 'Fighting Style',
                    level: 1,
                    count: 1,
                    kind: 'feat',
                    featTypes: ['fightingStyle'],
                },
            ],
        },
        {
            level: 4,
            abilities: [],
            choices: [
                {
                    id: 'asi-4',
                    label: 'Ability Score Improvement',
                    level: 4,
                    count: 1,
                    kind: 'feat',
                    featTypes: ['general'],
                },
            ],
        },
        { level: 5, abilities: [note('extra-attack')] },
        { level: 9, abilities: [note('indomitable')] },
    ],
    subclasses: [
        {
            id: 'champion',
            name: 'Champion',
            features: [
                { level: 3, abilities: [note('improved-critical')] },
                { level: 7, abilities: [note('additional-style')] },
            ],
        },
    ],
});

const cleric = cls({
    id: 'cls-cleric',
    name: 'Cleric',
    savingThrows: ['wisdom', 'charisma'],
    caster: 'full',
    spellcastingAbility: 'wisdom',
    columns: [
        column('channel-divinity', (l) => (l < 2 ? '' : '2'), {
            rest: 'short',
            regain: 1,
        }),
    ],
    features: [{ level: 2, abilities: [note('turn-undead')] }],
});

const warlock = cls({
    id: 'cls-warlock',
    name: 'Warlock',
    savingThrows: ['wisdom', 'charisma'],
    caster: 'pact',
    spellcastingAbility: 'charisma',
    features: [
        {
            level: 1,
            abilities: [],
            choices: [
                {
                    id: 'invocations',
                    label: 'Invocations',
                    level: 1,
                    count: 1,
                    kind: 'option',
                    options: [
                        {
                            id: 'armor-of-shadows',
                            name: 'Armor of Shadows',
                            abilities: [note('mage-armor')],
                            spells: [
                                {
                                    level: 1,
                                    spellId: 'sp-mage-armor',
                                    grant: { uses: 0, rest: 'long' },
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
});

const initiate: FeatData = {
    id: 'f-initiate',
    name: 'Magic Initiate (Wizard)',
    icon: null,
    type: 'origin',
    prerequisite: {},
    repeatable: true,
    description: null,
    abilities: [],
    choices: [
        {
            id: 'ability',
            label: 'Spellcasting Ability',
            level: 1,
            count: 1,
            kind: 'option',
            bindsAbility: true,
            options: [
                { id: 'intelligence', name: 'Intelligence', abilities: [] },
                { id: 'wisdom', name: 'Wisdom', abilities: [] },
            ],
        },
        {
            id: 'spell',
            label: 'Level 1 spell',
            level: 1,
            count: 1,
            kind: 'spell',
            castWithBound: true,
            spells: { lists: ['Wizard'], minLevel: 1, maxLevel: 1 },
            grant: { uses: 1, rest: 'long', via: 'slotOrGrant' },
        },
    ],
};

const sage: BackgroundData = {
    id: 'bg-sage',
    name: 'Sage',
    icon: null,
    description: null,
    skillProficiencies: ['arcana', 'history'],
    toolProficiencies: ['Calligrapher'],
    originFeatId: initiate.id,
    equipmentText: 'Book',
    choices: [],
};

const highElfLike = {
    ...elf,
    choices: [
        ...elf.choices,
        {
            id: 'gift',
            label: 'Gift',
            level: 1,
            count: 1,
            kind: 'option' as const,
            options: [
                {
                    id: 'faerie',
                    name: 'Faerie',
                    abilities: [],
                    spells: [
                        {
                            level: 3,
                            spellId: 'sp-faerie-fire',
                            grant: {
                                uses: 'proficiency' as const,
                                rest: 'long' as const,
                            },
                        },
                    ],
                },
            ],
        },
    ],
};

const race = (over: { name: string } & Record<string, unknown>) => ({
    id: `race-${over.name}`,
    campaignId: 'c1',
    abilities: [],
    choices: [],
    passiveAbility: null,
    spellSlotProgression: null,
    ...over,
});

export const HERO_RACES = {
    Elf: race({
        ...highElfLike,
        abilities: [note('fey-ancestry')],
    }),
    Human: race({ name: 'Human', abilities: [note('resourceful')] }),
    Knight: race({
        name: 'Knight',
        spellSlotProgression: [
            { level: 1, slots: 4 },
            { level: 2, slots: 2 },
        ],
    }),
};

export const HERO_LIBRARY = {
    classesById: byId([fighter, cleric, warlock, sorcerer]),
    featsById: byId([alert, archery, grappler, initiate]),
    backgroundsById: byId([sage]),
};

export const CHAIN_MAIL = {
    id: 'art-chain',
    campaignId: 'c1',
    name: 'Chain Mail',
    slot: 'armor',
    setId: null,
    bonuses: {},
    abilities: [],
    icon: null,
    ...armorStatsColumns({
        category: 'heavy',
        base: 16,
        strength: 13,
        stealthDisadvantage: true,
    }),
};

export const heroRow = (over: Record<string, unknown>) => ({
    id: 'ch1',
    campaignId: 'c1',
    name: 'Hero',
    race: 'Human',
    class: '',
    level: 1,
    strength: 12,
    dexterity: 14,
    constitution: 13,
    intelligence: 10,
    wisdom: 11,
    charisma: 16,
    armorClass: 15,
    speed: 30,
    initiative: 0,
    morale: 0,
    controlledBy: 'u1',
    immunities: [],
    knownSpells: ['sp-known'],
    savingThrows: {},
    skills: {},
    spellSlots: {},
    spellcastingAbility: null,
    personalSkillId: null,
    archetype: null,
    primaryAbility: null,
    seenLevel: null,
    subclass: null,
    classes: [],
    raceChoices: {},
    feats: [],
    backgroundId: null,
    backgroundChoices: {},
    backgroundFeatPicks: {},
    skillTreeProgress: {},
    equipment: {},
    ...over,
});

const WEARS_CHAIN = { inventory: { equipped: { armor: CHAIN_MAIL.id } } };

export const SRD_RULES = parseRules({
    system: { key: 'dnd5e' },
    classes: { enabled: true },
});

const HOMM_RULES = parseRules({ system: { key: 'homm' } });

export const HEROES = {
    oneClass: {
        rules: SRD_RULES,
        row: heroRow({
            ...WEARS_CHAIN,
            level: 5,
            savingThrows: { dexterity: true },
            classes: [
                {
                    classId: fighter.id,
                    level: 5,
                    choices: { 'fighting-style': [{ id: archery.id }] },
                },
            ],
        }),
    },
    multiclass: {
        rules: SRD_RULES,
        row: heroRow({
            level: 6,
            classes: [
                {
                    classId: cleric.id,
                    level: 3,
                },
                {
                    classId: sorcerer.id,
                    level: 3,
                    choices: {
                        cantrips: [{ id: 'sp-firebolt' }],
                        metamagic: [{ id: 'quickened' }],
                    },
                },
            ],
            skills: { religion: 2, stealth: 0.5 },
        }),
    },
    pactSlots: {
        rules: SRD_RULES,
        row: heroRow({
            race: 'Elf',
            level: 5,
            raceChoices: {
                'elven-lineage': [{ id: 'wood-elf' }],
                'keen-senses': [{ id: 'perception' }],
                gift: [{ id: 'faerie' }],
            },
            classes: [
                {
                    classId: warlock.id,
                    level: 5,
                    choices: { invocations: [{ id: 'armor-of-shadows' }] },
                },
            ],
        }),
    },
    subclassAndFeats: {
        rules: SRD_RULES,
        row: heroRow({
            ...WEARS_CHAIN,
            strength: 15,
            level: 4,
            backgroundId: sage.id,
            backgroundFeatPicks: {
                ability: [{ id: 'intelligence' }],
                spell: [{ id: 'sp-shield' }],
            },
            feats: [{ id: alert.id, source: 'dm' }],
            classes: [
                {
                    classId: fighter.id,
                    subclassId: 'champion',
                    level: 4,
                    choices: {
                        'asi-4': [
                            {
                                id: grappler.id,
                                picks: { 'grappler-asi': [{ id: 'strength' }] },
                            },
                        ],
                    },
                },
            ],
        }),
    },
    withoutClasses: {
        rules: SRD_RULES,
        row: heroRow({
            ...WEARS_CHAIN,
            level: 3,
            savingThrows: { wisdom: true, charisma: true },
            spellcastingAbility: 'wisdom',
            spellSlots: { '1': { max: 3, current: 1 } },
            backgroundId: sage.id,
            feats: [{ id: alert.id, source: 'dm' }],
        }),
    },
    raceSlotTable: {
        rules: HOMM_RULES,
        row: heroRow({ race: 'Knight', level: 4, archetype: 'warrior' }),
    },
    lostClass: {
        rules: SRD_RULES,
        row: heroRow({
            race: 'Elf',
            level: 4,
            raceChoices: { 'elven-lineage': [{ id: 'drow' }] },
            classes: [{ classId: 'gone', level: 4 }],
        }),
    },
};

export type HeroKey = keyof typeof HEROES;
