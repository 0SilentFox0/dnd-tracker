import { durationRounds } from '@/lib/utils/abilities/engine/core/duration';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { formFor } from '@/lib/utils/battle/transform/form-rules';
import type { TransformRequest } from '@/lib/utils/battle/transform/types';
import type {
    SpellEffect,
    TransformEffect,
} from '@/lib/utils/spells/model/schema';

const isTransform = (e: SpellEffect): e is TransformEffect =>
    e.kind === 'transform';

export function transformRequests(
    state: SpellCastState,
    effects: SpellEffect[],
    round: number,
    castId: string,
    concentrationOf?: TransformRequest['concentrationOf'],
    picked: { pickedId?: string; pickedIds?: Record<string, string> } = {}
): TransformRequest[] {
    return effects.filter(isTransform).flatMap((e) => {
        const rounds = durationRounds(e.duration, state.caster, state.rng);

        return state.targetIds
            .filter((id) => {
                const outcome = state.outcomes.get(id);

                return !!outcome && !outcome.skip && !outcome.negateEffects;
            })
            .flatMap((targetId) => {
                const unitId = formFor(e, targetId, picked);

                return unitId ? [{ targetId, unitId }] : [];
            })
            .map(({ targetId, unitId }) => ({
                targetId,
                casterId: state.caster.basicInfo.id,
                unitId,
                effect: e,
                ...(e.hpMode && { hpMode: e.hpMode }),
                spellId: state.spell.id,
                spellName: state.spell.name,
                castId,
                expiresRound: round + rounds,
                ...(concentrationOf && { concentrationOf }),
            }));
    });
}
