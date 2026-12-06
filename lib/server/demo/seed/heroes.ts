import type { Prisma } from '@prisma/client';

import type { DemoIds } from './ids';
import { json, type NamedRow, picked, targetId } from './lib';

import { deriveClassApplication } from '@/lib/utils/characters/classes/application';
import { toGameClassData } from '@/lib/utils/characters/classes/row';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { splitColumnView } from '@/lib/utils/rules/systems/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { CharacterClassEntry } from '@/types/classes';

type Scores = Record<
    | 'strength'
    | 'dexterity'
    | 'constitution'
    | 'intelligence'
    | 'wisdom'
    | 'charisma',
    number
>;

export interface HeroSheet {
    id: string;
    name: string;
    race: string;
    background: string;
    backgroundId: string;
    entry: CharacterClassEntry;
    subclassName: string;
    scores: Scores;
    armorClass: number;
    initiative: number;
    savingThrows: Record<string, boolean>;
    skills: Record<string, boolean>;
    languages: string[];
    spellcastingAbility?: string;
    knownSpells?: string[];
    raceChoices?: Prisma.InputJsonValue;
    backgroundChoices: Prisma.InputJsonValue;
    backgroundFeatPicks?: Prisma.InputJsonValue;
}

type Tx = Prisma.TransactionClient;

function heroRowData<T extends object>(data: T, rules: Ruleset) {
    const characteristics = splitColumnView(
        data as Record<string, unknown>,
        ruleSystemOf(rules),
        undefined
    ).characteristics;

    return characteristics ? { ...data, characteristics } : data;
}

export async function upsertHero(
    tx: Tx,
    sheet: HeroSheet,
    ctx: {
        campaignId: string;
        userId: string;
        rules: Ruleset;
        maxLevel: number;
    }
) {
    const row = await tx.gameClass.findUniqueOrThrow({
        where: { id: sheet.entry.classId },
    });

    const cls = toGameClassData(row);

    const subclass = cls.subclasses.find((s) => s.name === sheet.subclassName);

    if (!subclass)
        throw new Error(
            `Missing subclass ${sheet.subclassName} of ${cls.name}.`
        );

    const entry = { ...sheet.entry, subclassId: subclass.id };

    const applied = deriveClassApplication(
        {
            rules: ctx.rules,
            maxLevel: ctx.maxLevel,
            entries: [entry],
            spellcastingAbility: sheet.spellcastingAbility ?? null,
        },
        { [cls.id]: cls }
    );

    if (!applied.ok || !applied.data)
        throw new Error(
            `Could not derive the class progression of ${sheet.name}.`
        );

    const data = heroRowData(
        {
            campaignId: ctx.campaignId,
            controlledBy: ctx.userId,
            type: 'player',
            name: sheet.name,
            class: applied.data.class,
            subclass: applied.data.subclass,
            classes: json([entry]),
            race: sheet.race,
            background: sheet.background,
            backgroundId: sheet.backgroundId,
            level: entry.level,
            ...sheet.scores,
            armorClass: sheet.armorClass,
            initiative: sheet.initiative,
            speed: 30,
            savingThrows: json(sheet.savingThrows),
            skills: json(sheet.skills),
            spellcastingAbility: sheet.spellcastingAbility ?? null,
            spellSlots: json(applied.data.spellSlots),
            knownSpells: json(sheet.knownSpells ?? []),
            proficiencies: json(cls.proficiencies),
            languages: json(sheet.languages),
            feats: json([]),
            backgroundChoices: sheet.backgroundChoices,
            backgroundFeatPicks: sheet.backgroundFeatPicks ?? json({}),
            raceChoices: sheet.raceChoices ?? json({}),
            status: 'active',
        },
        ctx.rules
    );

    await tx.character.upsert({
        where: { id: sheet.id },
        create: {
            id: sheet.id,
            ...data,
        } as Prisma.CharacterUncheckedCreateInput,
        update: data as Prisma.CharacterUncheckedUpdateInput,
    });

    return { cls, applied: applied.data };
}

export const HERO_SPELL_NAMES = {
    cantrips: ['Guidance', 'Sacred Flame', 'Light', 'Thaumaturgy'],
    prepared: [
        'Bless',
        'Cure Wounds',
        'Healing Word',
        'Shield of Faith',
        'Aid',
        'Lesser Restoration',
        'Spiritual Weapon',
        'Dispel Magic',
        'Guiding Bolt',
    ],
} as const;

export const clericSpellNames = [
    ...HERO_SPELL_NAMES.cantrips,
    ...HERO_SPELL_NAMES.prepared,
];

export function extraHeroSheets(
    bundle: {
        classes: unknown[];
        feats: unknown[];
        backgrounds: unknown[];
        spells: unknown[];
    },
    idMap: ReadonlyMap<string, string>,
    ids: DemoIds
): HeroSheet[] {
    const classes = bundle.classes as NamedRow[];

    const feats = bundle.feats as NamedRow[];

    const backgrounds = bundle.backgrounds as NamedRow[];

    const spells = bundle.spells as NamedRow[];

    const classId = (name: string) => targetId(classes, idMap, name, 'class');

    const feat = (name: string) => targetId(feats, idMap, name, 'feat');

    const background = (name: string) =>
        targetId(backgrounds, idMap, name, 'background');

    const spellIds = (names: readonly string[]) =>
        names.map((name) => ({ id: targetId(spells, idMap, name, 'spell') }));

    const asi = (...scores: string[]) =>
        picked(feat('Ability Score Improvement'), {
            'ability-score-increase': scores.map((id) => ({ id })),
        });

    const cleric = spellIds(clericSpellNames);

    const prepared = spellIds(HERO_SPELL_NAMES.prepared);

    const cantrips = spellIds(HERO_SPELL_NAMES.cantrips);

    return [
        {
            id: ids.characters.fighter,
            name: 'Brask Stonehelm, shield captain',
            race: 'Dwarf',
            background: 'Criminal',
            backgroundId: background('Criminal'),
            subclassName: 'Champion',
            entry: {
                classId: classId('Fighter'),
                level: 5,
                choices: {
                    'fighting-style-1': [picked(feat('Defense'))],
                    'weapon-mastery-1': [
                        { id: 'greatsword' },
                        { id: 'handaxe' },
                        { id: 'javelin' },
                        { id: 'longbow' },
                    ],
                    'ability-score-improvement-4': [
                        asi('strength', 'strength'),
                    ],
                },
            },
            scores: {
                strength: 18,
                dexterity: 14,
                constitution: 16,
                intelligence: 10,
                wisdom: 12,
                charisma: 8,
            },
            armorClass: 19,
            initiative: 2,
            savingThrows: { strength: true, constitution: true },
            skills: {
                athletics: true,
                perception: true,
                sleightOfHand: true,
                stealth: true,
            },
            languages: ['Common', 'Dwarvish'],
            backgroundChoices: json({
                'ability-scores': [
                    { id: 'dexterity' },
                    { id: 'constitution' },
                    { id: 'constitution' },
                ],
            }),
        },
        {
            id: ids.characters.cleric,
            name: 'Pip Thistledown, bell-keeper',
            race: 'Halfling',
            background: 'Soldier',
            backgroundId: background('Soldier'),
            subclassName: 'Life Domain',
            entry: {
                classId: classId('Cleric'),
                level: 5,
                choices: {
                    'divine-order-1': [{ id: 'thaumaturge' }],
                    cantrips,
                    'prepared-spells': prepared,
                    'ability-score-improvement-4': [asi('wisdom', 'wisdom')],
                },
            },
            scores: {
                strength: 12,
                dexterity: 12,
                constitution: 15,
                intelligence: 10,
                wisdom: 18,
                charisma: 13,
            },
            armorClass: 18,
            initiative: 1,
            savingThrows: { wisdom: true, charisma: true },
            skills: {
                athletics: true,
                intimidation: true,
                insight: true,
                medicine: true,
                religion: true,
            },
            spellcastingAbility: 'wisdom',
            knownSpells: cleric.map((spell) => spell.id),
            languages: ['Common', 'Halfling'],
            backgroundChoices: json({
                'ability-scores': [
                    { id: 'strength' },
                    { id: 'constitution' },
                    { id: 'constitution' },
                ],
                'gaming-set': [{ id: 'dice-set' }],
            }),
        },
        {
            id: ids.characters.rogue,
            name: 'Sable Quill, lantern runner',
            race: 'Elf',
            background: 'Criminal',
            backgroundId: background('Criminal'),
            subclassName: 'Thief',
            entry: {
                classId: classId('Rogue'),
                level: 5,
                choices: {
                    'expertise-1': [{ id: 'stealth' }, { id: 'perception' }],
                    'weapon-mastery-1': [{ id: 'dagger' }, { id: 'shortbow' }],
                    'ability-score-improvement-4': [
                        asi('dexterity', 'dexterity'),
                    ],
                },
            },
            scores: {
                strength: 8,
                dexterity: 18,
                constitution: 14,
                intelligence: 12,
                wisdom: 13,
                charisma: 10,
            },
            armorClass: 15,
            initiative: 4,
            savingThrows: { dexterity: true, intelligence: true },
            skills: {
                acrobatics: true,
                deception: true,
                insight: true,
                perception: true,
                sleightOfHand: true,
                stealth: true,
            },
            languages: ['Common', 'Elvish', 'Thieves’ Cant'],
            raceChoices: json({
                'elven-lineage': [{ id: 'wood-elf' }],
                'keen-senses': [{ id: 'perception' }],
            }),
            backgroundChoices: json({
                'ability-scores': [
                    { id: 'dexterity' },
                    { id: 'dexterity' },
                    { id: 'constitution' },
                ],
            }),
        },
    ];
}
