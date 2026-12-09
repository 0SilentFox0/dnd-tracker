import type { BattleParticipant } from '@/types/battle';

const norm = (s: string) => s.trim().toLowerCase();

export const creatureTypeIn = (
    types: readonly string[],
    type: string | undefined
): boolean => !!type && types.some((t) => norm(t) === norm(type));

/** The type spells and magical effects see: a `creatureTypeAs` mask wins over the sheet's own. */
export function creatureTypeOf(p: BattleParticipant): string | undefined {
    for (const e of p.battleData.activeEffects)
        for (const a of e.abilityEffects ?? [])
            if (a.kind === 'flag' && a.flag === 'creatureTypeAs') return a.type;

    return p.abilities.creatureType;
}
