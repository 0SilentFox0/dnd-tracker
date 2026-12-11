import { resolveFlat } from '@/lib/utils/abilities/engine/core/flat';
import type { Effect } from '@/lib/utils/abilities/schema';
import type { BattleParticipant } from '@/types/battle';

const isFormula = (v: unknown): v is { formula: string } =>
    typeof v === 'object' && v !== null && 'formula' in v;

/** A timed stat/damage bonus is read from its bearer later, so a caster formula is resolved once at cast time. */
export function freezeCasterFormulas(
    effect: Effect,
    caster: BattleParticipant | undefined,
    participants: BattleParticipant[]
): Effect {
    if (
        !caster ||
        (effect.kind !== 'modifyStat' && effect.kind !== 'damageBonus')
    )
        return effect;

    const frozen = (v: unknown) =>
        isFormula(v)
            ? Math.floor(
                  resolveFlat(v, caster, participants)
              )
            : undefined;

    const flat = frozen(effect.flat);

    const percent = frozen(effect.percent);

    if (flat === undefined && percent === undefined) return effect;

    return {
        ...effect,
        ...(flat !== undefined && { flat }),
        ...(percent !== undefined && { percent }),
    };
}
