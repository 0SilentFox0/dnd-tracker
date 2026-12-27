import type { ContentKind } from '@/lib/constants/content/kinds';

const text = 'A text';

const icon = 'https://x.test/a.png';

const note = (id: string) => ({
    id,
    name: id,
    trigger: { event: 'passive' },
    effects: [{ kind: 'note', text }],
});

const tier = (n: number) => ({
    name: `Tier ${n}`,
    status: 'silver 1',
    earningSkill: 'athletics',
    characteristics: ['ws'],
    skills: ['athletics'],
    talents: ['talent-1'],
    trappings: ['Rope'],
});

export interface FullRow {
    system: 'dnd5e' | 'homm' | 'wfrp';
    body: Record<string, unknown>;
}

/** Rows that together fill every field the update schema of a kind has; the guard refuses a kind that misses one */
export const FULL_ROWS: Partial<Record<ContentKind, FullRow[]>> = {
    units: [
        {
            system: 'homm',
            body: {
                name: 'Full',
                raceId: 'race-1',
                level: 4,
                strength: 11,
                dexterity: 12,
                constitution: 13,
                intelligence: 14,
                wisdom: 15,
                charisma: 16,
                armorClass: 17,
                initiative: 3,
                speed: 35,
                gridSize: 2,
                maxHp: 44,
                proficiencyBonus: 5,
                attacks: [
                    {
                        name: 'Bite',
                        type: 'melee',
                        targetType: 'aoe',
                        attackBonus: 5,
                        damageType: 'piercing',
                        damageDice: '2d6',
                        range: '5 ft',
                        properties: 'finesse',
                        maxTargets: 2,
                        damageDistribution: [60, 40],
                        guaranteedDamage: 1,
                        traits: ['finesse'],
                        versatileDice: '1d10',
                    },
                ],
                abilities: [note('a1')],
                immunities: ['fire'],
                knownSpells: ['spell-1'],
                statblock: {
                    creatureType: 'dragon',
                    size: 'large',
                    alignment: 'neutral',
                    senses: { darkvision: 60, passivePerception: 14 },
                    movement: { fly: 60, hover: true },
                    languages: 'Draconic',
                    telepathy: 30,
                    lairResistances: 1,
                },
                spellcasting: {
                    ability: 'wisdom',
                    dc: 15,
                    attackBonus: 7,
                    spells: [
                        {
                            spellId: 'spell-2',
                            perBattle: 1,
                            recharge: 5,
                            castLevel: 3,
                            dc: 14,
                            attackBonus: 6,
                            legendaryOnly: true,
                        },
                    ],
                },
                minTargets: 2,
                maxTargets: 3,
                morale: 2,
                avatar: icon,
                characteristics: { ext: { other: { a: 1 } } },
                cr: 5,
                xp: 1700,
                multiattack: 2,
                legendaryActions: 3,
                legendaryResistances: 2,
                saveProficiencies: ['wisdom'],
            },
        },
        {
            system: 'wfrp',
            body: {
                name: 'Full',
                characteristics: {
                    base: { ws: 41, bs: 22 },
                    advances: { ws: 5 },
                    move: 6,
                    skillAdvances: { athletics: 10 },
                    fate: 2,
                    fortune: 3,
                    extraWounds: 1,
                    talents: { 'talent-1': 2 },
                    other: { a: 1 },
                },
            },
        },
    ],
    spells: [
        {
            system: 'dnd5e',
            body: {
                executionMode: 'utility',
                name: 'Full',
                level: 3,
                groupId: 'group-1',
                icon,
                description: text,
                appearanceDescription: text,
                cost: 'reaction',
                casting: {
                    magic: { cn: 4, kind: 'arcane', overcast: 'dice' },
                    rounds: 10,
                    actionAmount: 2,
                    text,
                    trigger: text,
                    reactionOn: {
                        on: 'hitAgainst',
                        whose: 'ally',
                        attackKind: 'melee',
                    },
                    limits: { perTurn: 1, cooldownRounds: 2 },
                    exploding: { max: 2 },
                },
                dice: 2,
                targeting: { kind: 'enemy' },
                resolution: {
                    kind: 'save',
                    ability: 'wisdom',
                    onSuccess: 'half',
                },
                spellEffects: [{ kind: 'note', text }],
                raceModifiers: [{ raceId: 'race-1', percent: -50 }],
                stackable: true,
                maxStacks: 3,
                concentration: true,
                ritual: true,
                dieSides: 8,
                upcastDice: 1,
                upcastTargets: 2,
                addAbilityMod: true,
                fixedDice: true,
                damageBonus: 3,
                fx: { archetype: 'bolt', element: 'fire', aura: 'burning' },
                lists: ['wizard'],
                ingredients: [
                    {
                        name: 'Pearl',
                        qty: 2,
                        minGp: 50,
                        consumed: true,
                        focus: false,
                    },
                ],
                componentFlags: { v: true, s: true, m: true },
            },
        },
    ],
    artifacts: [
        {
            system: 'dnd5e',
            body: {
                name: 'Full',
                description: text,
                rarity: 'rare',
                slot: 'armor',
                abilities: [note('a1')],
                armor: {
                    category: 'heavy',
                    base: 18,
                    dexCap: 0,
                    strength: 15,
                    stealthDisadvantage: true,
                },
                item: {
                    unique: true,
                    attunement: true,
                    charges: { max: 3, rest: 'long' },
                    spells: [{ spellId: 'spell-1', cost: 1 }],
                    parameter: {
                        kind: 'damageType',
                        options: [{ key: 'fire', label: 'Fire' }],
                    },
                },
                setId: 'set-1',
                icon,
            },
        },
        {
            system: 'dnd5e',
            body: {
                name: 'Weapon',
                slot: 'weapon',
                weapon: {
                    damageDice: '1d8',
                    damageType: 'slashing',
                    attackType: 'melee',
                    range: '5 ft',
                    properties: 'sharp',
                    attackBonus: 1,
                    damageBonus: 2,
                    minTargets: 1,
                    maxTargets: 2,
                    traits: ['finesse'],
                    versatileDice: '1d10',
                    weaponCategory: 'martial',
                },
                item: { consumable: true },
            },
        },
        {
            system: 'dnd5e',
            body: {
                name: 'Property',
                slot: 'weapon',
                weapon: { attackBonus: 1, damageBonus: 1 },
                item: {
                    property: {
                        appliesTo: { kinds: ['weapon'], attackType: 'melee' },
                        nameTemplate: '{base} +1',
                    },
                },
            },
        },
        {
            system: 'wfrp',
            body: {
                name: 'Stats',
                slot: 'weapon',
                systemStats: {
                    type: 'weapon',
                    group: 'basic',
                    reach: 'long',
                    damage: { addSb: true, flat: 4 },
                    qualities: [],
                    flaws: [],
                    twoHanded: true,
                    weight: 2,
                    price: 240,
                },
            },
        },
    ],
    races: [
        {
            system: 'dnd5e',
            body: {
                name: 'Full',
                icon,
                color: '#112233',
                availableSkills: ['main-1'],
                disabledSkills: ['skill-1'],
                passiveAbility: {
                    creatureType: 'Humanoid',
                    name: 'Skin of stone',
                    icon,
                    description: text,
                    appearanceDescription: text,
                    statImprovements: '+1',
                    statModifiers: { strength: { bonus: true } },
                },
                abilities: [note('a1')],
                choices: [
                    {
                        id: 'lineage',
                        label: 'Lineage',
                        level: 1,
                        count: 1,
                        kind: 'option',
                        lineage: true,
                        options: [{ id: 'a', name: 'A', abilities: [] }],
                    },
                ],
                spellSlotProgression: [{ level: 1, slots: 2 }],
            },
        },
    ],
    feats: [
        {
            system: 'dnd5e',
            body: {
                name: 'Full',
                icon,
                type: 'epicBoon',
                prerequisite: {
                    manualText: [text],
                    level: 4,
                    scores: { abilities: ['strength'], min: 13 },
                    text,
                },
                repeatable: true,
                xpCost: 100,
                maxRank: 3,
                description: text,
                abilities: [note('a1')],
                choices: [
                    {
                        id: 'skill',
                        label: 'Skill',
                        level: 1,
                        count: 1,
                        kind: 'skill',
                        skills: ['athletics'],
                    },
                ],
            },
        },
    ],
    classes: [
        {
            system: 'dnd5e',
            body: {
                name: 'Full',
                icon,
                color: '#112233',
                hitDie: 10,
                savingThrows: ['strength'],
                proficiencies: {
                    armor: ['Light'],
                    weapons: ['Simple'],
                    tools: ['Lute'],
                    multiclass: {
                        armor: ['Light'],
                        weapons: ['Simple'],
                        skills: { count: 1, from: ['athletics'] },
                    },
                    half: true,
                },
                skillChoices: { count: 2, from: ['athletics', 'arcana'] },
                caster: 'full',
                spellcastingAbility: 'wisdom',
                features: [{ level: 1, abilities: [note('a1')] }],
                subclassLevel: 3,
                subclasses: [
                    {
                        id: 'sub',
                        name: 'Sub',
                        icon,
                        features: [{ level: 3, abilities: [note('a2')] }],
                    },
                ],
                columns: [
                    {
                        key: 'rages',
                        label: 'Rages',
                        values: Array(20).fill('2'),
                    },
                ],
                spellList: 'wizard',
            },
        },
    ],
    backgrounds: [
        {
            system: 'dnd5e',
            body: {
                name: 'Full',
                icon,
                description: text,
                choices: [
                    {
                        id: 'scores',
                        label: 'Scores',
                        level: 1,
                        kind: 'abilityScore',
                        count: 3,
                        points: 3,
                        abilities: ['wisdom', 'charisma', 'strength'],
                        maxPerAbility: 2,
                        max: 20,
                    },
                ],
                skillProficiencies: ['athletics'],
                toolProficiencies: ['Lute'],
                originFeatId: 'feat-1',
                equipmentText: text,
            },
        },
    ],
    careers: [
        {
            system: 'wfrp',
            body: {
                name: 'Full',
                icon,
                class: 'Warriors',
                tiers: [1, 2, 3, 4].map(tier),
            },
        },
    ],
    skills: [
        {
            system: 'homm',
            body: {
                basicInfo: { name: 'Full', description: text, icon },
                spellData: {
                    spellId: 'spell-1',
                    spellGroupId: 'group-1',
                    grantedSpellId: 'spell-2',
                },
                abilities: [note('a1')],
                mainSkillData: { mainSkillId: 'main-1' },
                image: icon,
                appearanceDescription: text,
            },
        },
    ],
    'main-skills': [
        {
            system: 'homm',
            body: {
                name: 'Full',
                color: '#112233',
                icon,
                isEnableInSkillTree: true,
                spellGroupId: 'group-1',
                role: 'attack',
            },
        },
    ],
};
