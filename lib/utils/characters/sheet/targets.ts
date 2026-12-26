import { AttackType } from '@/lib/constants/battle';
import { kindTargetsBonus } from '@/lib/utils/abilities/build/bake';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterSheet } from '@/types/characters/sheet';

export function targetsOf(p: BattleParticipant): CharacterSheet['targets'] {
    const max = p.combatStats.maxTargets ?? 1;

    const bonus = kindTargetsBonus(p, AttackType.RANGED);

    return {
        min: p.combatStats.minTargets ?? 1,
        max,
        ...(bonus > 0 && { rangedMax: max + bonus }),
    };
}

export function targetsLabel(
    targets: CharacterSheet['targets'],
    ranged: (count: number) => string
): string {
    const base =
        targets.min === targets.max
            ? String(targets.max)
            : `${targets.min}–${targets.max}`;

    return targets.rangedMax === undefined
        ? base
        : `${base} (${ranged(targets.rangedMax)})`;
}
