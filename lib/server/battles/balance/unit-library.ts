import type { Prisma } from '@prisma/client';

import { ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { unitResistances } from '@/lib/utils/battle/balance/resist';
import type { UnitStats } from '@/lib/utils/battle/balance/stats';
import {
    summonedUnitIds,
    UNIT_SPELL_SELECT,
    unitRowStats,
    type UnitSpellRow,
} from '@/lib/utils/battle/balance/unit-library';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import { saveDcBaseOf } from '@/lib/utils/battle/spell/numbers/save-dc';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { type Ruleset } from '@/lib/utils/rules';
import { withoutMechanics } from '@/lib/utils/rules/mechanics/without-mechanics';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import { unitXp } from '@/lib/utils/units/monster';
import type { BattleParticipant } from '@/types/battle';
import type { RaceRow } from '@/types/content/races';

/** Every column the participant builder reads; the test runs it on rows without the others. */
const LIBRARY_UNIT_SELECT = {
    id: true,
    name: true,
    raceId: true,
    level: true,
    strength: true,
    dexterity: true,
    constitution: true,
    intelligence: true,
    wisdom: true,
    charisma: true,
    armorClass: true,
    initiative: true,
    speed: true,
    gridSize: true,
    maxHp: true,
    proficiencyBonus: true,
    attacks: true,
    knownSpells: true,
    immunities: true,
    maxTargets: true,
    minTargets: true,
    abilities: true,
    cr: true,
    xp: true,
    multiattack: true,
    legendaryActions: true,
    legendaryResistances: true,
    saveProficiencies: true,
    statblock: true,
    spellcasting: true,
    characteristics: true,
} satisfies Prisma.UnitSelect;

const LIBRARY_RACE_SELECT = {
    id: true,
    name: true,
    abilities: true,
} satisfies Prisma.RaceSelect;

type LibraryUnit = Prisma.UnitGetPayload<{
    select: typeof LIBRARY_UNIT_SELECT;
}>;

type LibraryRace = Prisma.RaceGetPayload<{
    select: typeof LIBRARY_RACE_SELECT;
}>;

/** The participants the battle would build; resistances (unit and race abilities, immunities) and system hit models read them. */
async function builtUnitsById(
    units: LibraryUnit[],
    races: LibraryRace[],
    rules: Ruleset
): Promise<Map<string, BattleParticipant>> {
    const racesById = Object.fromEntries(
        races.map((r) => [r.id, r as RaceRow])
    );

    const plain = withoutMechanics(rules);

    const built = await Promise.all(
        units.map((u) =>
            createBattleParticipantFromUnit(
                u as UnitFromPrisma,
                '',
                ParticipantSide.ENEMY,
                1,
                racesById,
                plain
            )
        )
    );

    return new Map(built.map((p, i) => [units[i].id, p]));
}

/** One narrow query for every spell the given units know. */
async function loadSpellsForUnits(
    campaignId: string,
    units: Array<{ knownSpells?: unknown }>
): Promise<Map<string, UnitSpellRow>> {
    const ids = new Set<string>();

    for (const u of units)
        if (Array.isArray(u.knownSpells))
            for (const id of u.knownSpells)
                if (typeof id === 'string') ids.add(id);

    if (ids.size === 0) return new Map();

    const rows = await prisma.spell.findMany({
        where: { campaignId, id: { in: [...ids] } },
        select: UNIT_SPELL_SELECT,
    });

    return new Map(rows.map((s) => [s.id, s as UnitSpellRow]));
}

async function loadSummonSources(campaignId: string): Promise<unknown[]> {
    const spells = await prisma.spell.findMany({
        where: {
            campaignId,
            spellEffects: { array_contains: [{ kind: 'summon' }] },
        },
        select: { spellEffects: true },
    });

    return spells.map((s) => s.spellEffects);
}

/** Everything the library stats read, so that two sets of rules can share one read */
export async function loadUnitLibraryRows(campaignId: string, rules: Ruleset) {
    const system = ruleSystemOf(rules);

    const [stored, races, summonSources] = await Promise.all([
        prisma.unit.findMany({
            where: { campaignId },
            select: LIBRARY_UNIT_SELECT,
        }),
        prisma.race.findMany({
            where: { campaignId },
            select: LIBRARY_RACE_SELECT,
        }),
        loadSummonSources(campaignId),
    ]);

    const units = stored.map((row) => withColumnView(row, system));

    return {
        units,
        races,
        summonSources,
        spellsById: await loadSpellsForUnits(campaignId, units),
    };
}

export type UnitLibraryRows = Awaited<ReturnType<typeof loadUnitLibraryRows>>;

export async function unitLibraryStats(
    { units: rows, races, summonSources, spellsById }: UnitLibraryRows,
    rules: Ruleset
): Promise<UnitStats[]> {
    const system = ruleSystemOf(rules);

    const { balance } = systemServerOf(rules);

    const builtById = await builtUnitsById(rows, races, rules);

    const summoned = summonedUnitIds([
        ...summonSources,
        ...rows.map((u) => u.abilities),
        ...races.map((r) => r.abilities),
    ]);

    return rows.map((u) => {
        const built = builtById.get(u.id);

        const base = unitRowStats(
            { ...u, xp: unitXp(u, system) },
            spellsById,
            built && unitResistances(built, rules),
            saveDcBaseOf(rules),
            system.participant?.unitStatblock?.(u as UnitFromPrisma) ?? false
        );

        const stats = built && balance ? balance.unitStats(base, built) : base;

        return summoned.has(u.id) ? { ...stats, summon: true } : stats;
    });
}

export async function loadUnitLibraryStats(
    campaignId: string,
    rules: Ruleset
): Promise<UnitStats[]> {
    return unitLibraryStats(
        await loadUnitLibraryRows(campaignId, rules),
        rules
    );
}
