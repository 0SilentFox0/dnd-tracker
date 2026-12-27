// Fighters of a battle, built by the production builders from made-up sheets and the spells of a pack
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Row, spellStore } from './db';

import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import type { BuildPreloaded } from '@/lib/server/battles/participant/from-character/resources';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import type { Rng } from '@/lib/utils/common/rng';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export type Pack = 'heroes-homm' | 'srd-5.2' | 'grim-d100';

const packFile = <T>(pack: Pack, name: string): T =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), 'data/templates', pack, `${name}.json`),
            'utf8'
        )
    ) as T;

export const packRules = (
    pack: Pack,
    patch: Record<string, unknown> = {}
): Ruleset =>
    parseRules({
        ...packFile<Record<string, unknown>>(pack, 'rules'),
        ...patch,
    });

export interface SpellRow extends Row {
    level: number;
    cost: string | null;
    targeting: { kind?: string } | null;
    spellEffects: { kind: string }[] | null;
}

const spellsRead = new Map<Pack, SpellRow[]>();

export function spellsOf(pack: Pack): SpellRow[] {
    const read =
        spellsRead.get(pack) ??
        packFile<Record<string, unknown>[]>(pack, 'spells').map(
            (s) =>
                ({
                    campaignId: 'c1',
                    groupId: null,
                    icon: null,
                    dice: null,
                    dieSides: null,
                    damageBonus: null,
                    fx: null,
                    componentFlags: null,
                    ingredients: [],
                    raceModifiers: [],
                    casting: null,
                    resolution: null,
                    ...s,
                    id: s.slug,
                }) as unknown as SpellRow
        );

    spellsRead.set(pack, read);

    return read;
}

export function storeSpells(pack: Pack): void {
    spellStore.clear();

    for (const row of spellsOf(pack)) spellStore.set(row.id, row);
}

export const isCounter = (s: SpellRow) =>
    !!s.spellEffects?.some((e) => e.kind === 'interruptCast');

export const pick = <T>(list: readonly T[], rng: Rng): T =>
    list[Math.floor(rng() * list.length)];

/** `count` spells by the seed, always with a cantrip, a reaction and a counter when the pack has them */
function knownSpells(pack: Pack, rng: Rng, count: number): string[] {
    const all = spellsOf(pack);

    const low = all.filter((s) => s.level <= 3);

    const must = [
        all.filter((s) => s.level === 0),
        all.filter((s) => s.cost === 'reaction'),
        all.filter(isCounter),
    ].flatMap((list) => (list.length ? [pick(list, rng).id] : []));

    return [
        ...new Set([
            ...must,
            ...Array.from({ length: count }, () => pick(low, rng).id),
        ]),
    ];
}

const slot = (level: number, max: number) => ({ max, current: max, level });

export type SlotTable = Record<string, ReturnType<typeof slot>>;

export const SLOT_TABLES: SlotTable[] = [
    { '1': slot(1, 4), '2': slot(2, 3), '3': slot(3, 2) },
    { '1': slot(1, 2), '2': slot(2, 1), '4': slot(4, 1), '9': slot(9, 1) },
    { universal: slot(1, 3) },
    { '1': slot(1, 3), pact: slot(3, 2) },
];

export interface HeroSheet {
    id: string;
    side: ParticipantSide;
    player: string;
    slots: SlotTable;
    row: Record<string, unknown>;
}

export function heroSheet(
    id: string,
    side: ParticipantSide,
    pack: Pack,
    rng: Rng
): HeroSheet {
    const score = () => 8 + Math.floor(rng() * 11);

    const known = knownSpells(pack, rng, 9);

    return {
        id,
        side,
        player: side === ParticipantSide.ALLY ? `user-${id}` : 'dm',
        slots: pick(SLOT_TABLES, rng),
        row: {
            id,
            campaignId: 'c1',
            type: 'player',
            controlledBy: side === ParticipantSide.ALLY ? `user-${id}` : 'dm',
            name: id,
            avatar: null,
            level: 1 + Math.floor(rng() * 9),
            class: 'Wizard',
            subclass: null,
            race: 'Human',
            subrace: null,
            alignment: null,
            strength: score(),
            dexterity: score(),
            constitution: score(),
            intelligence: score(),
            wisdom: score(),
            charisma: score(),
            armorClass: 10 + Math.floor(rng() * 6),
            initiative: Math.floor(rng() * 5),
            speed: 30,
            maxHp: 24 + Math.floor(rng() * 40),
            hpMultiplier: 1,
            meleeMultiplier: 1,
            rangedMultiplier: 1,
            minTargets: 1,
            maxTargets: 1,
            knownSpells: known,
            spellcastingAbility: 'intelligence',
            spellSaveDC: 13,
            spellAttackBonus: 5,
            savingThrows: {},
            skills: {},
            languages: [],
            proficiencies: {},
            characteristics: {},
            inventory: { id: `inv-${id}`, equipped: {}, backpack: [], items: [] },
            resources: {},
            sheetEffects: [],
            personalSkillId: null,
            archetype: null,
            primaryAbility: null,
            background: null,
            goals: [],
            inspiration: false,
        },
    };
}

const buildOf = (slots: SlotTable): NonNullable<BuildPreloaded['build']> => ({
    classes: [],
    selections: null,
    owners: [],
    saves: [],
    spellcastingAbility: 'intelligence',
    slots: structuredClone(slots),
    pools: {},
    abilityGroups: [],
    spellGrants: [],
});

export async function buildHero(
    sheet: HeroSheet,
    rules: Ruleset,
    resources: unknown = sheet.row.resources
): Promise<BattleParticipant> {
    const built = await createBattleParticipantFromCharacter(
        { ...sheet.row, resources } as never,
        'b1',
        sheet.side,
        undefined,
        undefined,
        { rules, artifactRows: [], build: buildOf(sheet.slots) }
    );

    return {
        ...built,
        basicInfo: { ...built.basicInfo, id: sheet.id },
    };
}

export async function buildCreature(
    id: string,
    pack: Pack,
    rules: Ruleset,
    rng: Rng
): Promise<BattleParticipant> {
    const score = () => 8 + Math.floor(rng() * 9);

    const built = await createBattleParticipantFromUnit(
        {
            id: `unit-${id}`,
            campaignId: 'c1',
            name: id,
            avatar: null,
            level: 1 + Math.floor(rng() * 8),
            raceId: null,
            armorClass: 10 + Math.floor(rng() * 6),
            initiative: Math.floor(rng() * 5),
            speed: 30,
            maxHp: 30 + Math.floor(rng() * 60),
            strength: score(),
            dexterity: score(),
            constitution: score(),
            intelligence: score(),
            wisdom: score(),
            charisma: score(),
            proficiencyBonus: 2,
            gridSize: 1,
            minTargets: 1,
            maxTargets: 1,
            multiattack: null,
            legendaryActions: 0,
            legendaryResistances: 0,
            saveProficiencies: [],
            knownSpells: knownSpells(pack, rng, 5),
            attacks: [
                {
                    name: 'Claw',
                    type: 'melee',
                    attackBonus: 4,
                    damageDice: '1d6',
                    damageType: 'slashing',
                },
            ],
            abilities: [],
            immunities: [],
            statblock: {},
        } as never,
        'b1',
        ParticipantSide.ENEMY,
        1,
        undefined,
        rules
    );

    return { ...built, basicInfo: { ...built.basicInfo, id } };
}
