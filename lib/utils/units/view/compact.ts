import type { Unit, UnitStatblock } from '@/types/content/units';

/** Row of `GET …/units?compact=1`: what pickers show and group by */
export type UnitCompact = Pick<
    Unit,
    'id' | 'name' | 'avatar' | 'level' | 'raceId'
> & { statblock?: Pick<UnitStatblock, 'creatureType'> };

export function unitCompact(unit: Unit): UnitCompact {
    const { id, name, avatar, level, raceId } = unit;

    const creatureType = unit.statblock?.creatureType;

    return {
        id,
        name,
        avatar,
        level,
        raceId,
        ...(creatureType && { statblock: { creatureType } }),
    };
}

export const unitKnowsSpell = (
    unit: Pick<Unit, 'knownSpells' | 'spellcasting'>,
    spellId: string
): boolean =>
    unit.knownSpells.includes(spellId) ||
    (unit.spellcasting?.spells ?? []).some((s) => s.spellId === spellId);
