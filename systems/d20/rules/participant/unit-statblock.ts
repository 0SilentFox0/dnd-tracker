import type {
    ParticipantPart,
    UnitPartRow,
} from '@/lib/utils/rules/systems/types';

export function isStatblockUnit<T extends { cr?: number | null }>(
    unit: T
): unit is T & { cr: number } {
    return unit.cr !== null && unit.cr !== undefined;
}

export const d20UnitCr: ParticipantPart<UnitPartRow> = (p, { row }) =>
    isStatblockUnit(row)
        ? { ...p, abilities: { ...p.abilities, cr: row.cr } }
        : p;
