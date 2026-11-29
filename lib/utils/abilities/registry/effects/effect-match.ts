import { markKey } from '@/lib/utils/abilities/engine/effects/marks';
import type { EffectMatch } from '@/lib/utils/abilities/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

/** `'grant'`: the carrier of this granted ability plus the states of the same cast from the same caster */
export function matchingEffects(
    holder: BattleParticipant,
    match: EffectMatch,
    ability: ResolvedAbility
): ActiveEffect[] {
    const effects = holder.battleData.activeEffects;

    if (match === 'grant') {
        const by = ability.grantedBy;

        const carrier = by && effects.find((e) => e.id === by.effectId);

        if (!by || !carrier) return [];

        if (!carrier.source) return [carrier];

        return effects.filter(
            (e) =>
                e.id === carrier.id ||
                (e.source?.participantId === by.casterId &&
                    e.source.abilityName === carrier.source?.abilityName)
        );
    }

    return effects.filter(
        (e) =>
            (!!match.condition &&
                e.effects.some((m) => m.type === match.condition)) ||
            (!!match.markId && e.abilityKey === markKey(match.markId))
    );
}

export function matchParams(match: EffectMatch): Record<string, string> {
    if (match === 'grant') return { kind: 'grant' };

    return match.condition
        ? { kind: 'condition', value: match.condition }
        : { kind: 'mark', value: match.markId ?? '' };
}
