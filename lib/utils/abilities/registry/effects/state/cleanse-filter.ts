import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { withActiveEffects } from '@/lib/utils/abilities/engine/core/participants';
import {
    removeEffects,
    restackConditions,
} from '@/lib/utils/battle/conditions/query';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

export interface CleanseFilter {
    conditions?: string[];
    spellIds?: string[];
    exhaustion?: 1;
    reductions?: true;
}

export const hasCleanseFilter = (f: CleanseFilter): boolean =>
    !!(f.conditions || f.spellIds || f.exhaustion || f.reductions);

const fromSpell = (e: ActiveEffect, id: string) =>
    e.abilityKey === `spell:${id}` || !!e.abilityKey?.startsWith(`spell:${id}#`);

const isReduction = (e: ActiveEffect) =>
    !!e.maxHpReduced ||
    (e.type === 'debuff' &&
        e.effects.some(
            (m) => m.value < 0 && (ABILITY_KEYS as readonly string[]).includes(m.type)
        ));

export function matchesCleanse(
    e: ActiveEffect,
    f: CleanseFilter
): boolean {
    if (f.conditions?.length && e.effects.some((m) => f.conditions?.includes(m.type)))
        return true;

    if (f.spellIds?.some((id) => fromSpell(e, id))) return true;

    return !!f.reductions && isReduction(e);
}

const isExhaustion = (e: ActiveEffect) =>
    e.effects.some((m) => m.type === 'exhaustion');

export function reduceExhaustion(p: BattleParticipant): BattleParticipant {
    const last = p.battleData.activeEffects.filter(isExhaustion).at(-1);

    if (!last) return p;

    const level = last.effects.find((m) => m.type === 'exhaustion')?.value ?? 1;

    if (level <= 1) return removeEffects(p, (e) => e === last).participant;

    return restackConditions(
        withActiveEffects(p, (list) =>
            list.map((e) =>
                e === last
                    ? {
                          ...e,
                          effects: e.effects.map((m) =>
                              m.type === 'exhaustion'
                                  ? { ...m, value: m.value - 1 }
                                  : m
                          ),
                      }
                    : e
            )
        )
    );
}
