import type { Prisma } from '@prisma/client';

import { abilitySummary } from '@/lib/utils/abilities/summary';
import { fromJson } from '@/lib/utils/common/records/json';
import { withOwnStarts } from '@/lib/utils/rules/scales/own-start';
import { flattenStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';
import { readSaveProficiencies } from '@/lib/utils/units/monster';
import type { Unit, UnitAttack } from '@/types/content/units';

const list = <T>(value: unknown): T[] =>
    Array.isArray(value) ? (value as T[]) : [];

export const readUnitSpellcasting = (stored: unknown) =>
    fromJson<Unit['spellcasting']>(stored ?? {});

export function toUnit(stored: Prisma.UnitGetPayload<object>): Unit {
    const row = flattenStoredColumns(withOwnStarts(stored));

    return {
        id: row.id,
        campaignId: row.campaignId,
        name: row.name,
        raceId: row.raceId,
        level: row.level,
        strength: row.strength,
        dexterity: row.dexterity,
        constitution: row.constitution,
        intelligence: row.intelligence,
        wisdom: row.wisdom,
        charisma: row.charisma,
        armorClass: row.armorClass,
        initiative: row.initiative,
        speed: row.speed,
        gridSize: row.gridSize,
        maxHp: row.maxHp,
        proficiencyBonus: row.proficiencyBonus,
        minTargets: row.minTargets,
        maxTargets: row.maxTargets,
        attacks: list<UnitAttack>(row.attacks),
        immunities: list<string>(row.immunities),
        knownSpells: list<string>(row.knownSpells),
        avatar: row.avatar,
        abilitySummary: abilitySummary('unit', row),
        cr: row.cr ?? null,
        xp: row.xp ?? null,
        multiattack: row.multiattack ?? 1,
        legendaryActions: row.legendaryActions ?? 0,
        legendaryResistances: row.legendaryResistances ?? 0,
        saveProficiencies: readSaveProficiencies(row.saveProficiencies),
        statblock: (row.statblock ?? {}) as Unit['statblock'],
        spellcasting: readUnitSpellcasting(row.spellcasting),
        characteristics: (row.characteristics ??
            undefined) as Unit['characteristics'],
    };
}
