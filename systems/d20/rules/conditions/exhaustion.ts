import { DEFAULT_RULES_EDITION } from '@/lib/constants/rules';
import {
    exhaustionLevel,
    type ExhaustionVariant,
    type StaticEffect,
    withActiveEffects,
} from '@/lib/utils/battle/kit';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

export function exhaustionEffects(
    level: number,
    variant: ExhaustionVariant
): StaticEffect[] {
    if (level < 1) return [];

    if (variant === '2024') {
        return [
            { kind: 'modifyStat', stat: 'attackBonus', flat: -2 * level },
            { kind: 'modifyStat', stat: 'savingThrow', flat: -2 * level },
            { kind: 'modifyStat', stat: 'speed', flat: -5 * level },
        ];
    }

    const effects: StaticEffect[] = [];

    if (level >= 2)
        effects.push({
            kind: 'modifyStat',
            stat: 'speed',
            percent: level >= 5 ? -100 : -50,
        });

    if (level >= 3)
        effects.push(
            { kind: 'flag', flag: 'disadvantage' } as StaticEffect,
            {
                kind: 'flag',
                flag: 'saveDisadvantage',
                abilities: 'all',
            } as StaticEffect
        );

    return effects;
}

const isExhaustion = (e: ActiveEffect) =>
    e.effects.some((m) => m.type === 'exhaustion');

/** Stacked instances act as one: the oldest carries what the total level does */
export function syncExhaustion(
    p: BattleParticipant,
    removed?: readonly ActiveEffect[]
): BattleParticipant {
    if (removed && !removed.some(isExhaustion)) return p;

    const stacks = p.battleData.activeEffects.filter(isExhaustion);

    if (!stacks.length) return p;

    const variant =
        stacks.find((e) => e.exhaustionVariant)?.exhaustionVariant ??
        DEFAULT_RULES_EDITION;

    const derived = exhaustionEffects(exhaustionLevel(p), variant);

    const oldest = stacks[0];

    return withActiveEffects(p, (list) =>
        list.map((e) => {
            if (!stacks.includes(e)) return e;

            const { abilityEffects: _drop, ...rest } = e;

            return e === oldest && derived.length
                ? { ...rest, abilityEffects: derived }
                : rest;
        })
    );
}
