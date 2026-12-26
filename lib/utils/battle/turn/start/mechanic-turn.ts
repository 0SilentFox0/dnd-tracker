import {
    findParticipant,
    isActive,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    runAbilities,
    runAbilityList,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type {
    AbilityRunContext,
    AbilityRunResult,
} from '@/lib/utils/abilities/engine/core/types';
import { forcedSkipsTurn } from '@/lib/utils/abilities/registry/effects/forced';
import { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

/** Someone who is up but whose effects take the turn away */
export function losesTurn(p: BattleParticipant): boolean {
    if (!isActive(p)) return false;

    const offMap = offMapOf(p);

    return (
        (hasEffectMarker(p, 'disable_melee_attacks') &&
            hasEffectMarker(p, 'disable_ranged_attacks') &&
            hasEffectMarker(p, 'disable_spell_casting')) ||
        forcedSkipsTurn(p.battleData.forcedAction?.action) ||
        (offMap?.mode === 'banish' && !offMap.escape)
    );
}

const isTurnMechanic = (a: ResolvedAbility) =>
    a.source.type === 'mechanic' && a.trigger.event === 'turnStart';

export const turnMechanicsOf = (p: BattleParticipant): ResolvedAbility[] =>
    p.battleData.resolvedAbilities?.filter(isTurnMechanic) ?? [];

const withBattleData = (
    ps: BattleParticipant[],
    id: string,
    data: Partial<BattleParticipant['battleData']>
) =>
    updateParticipant(ps, id, (p) => ({
        ...p,
        battleData: { ...p.battleData, ...data },
    }));

/** Turn mechanics of the actor, once per round: `mechanicsTurnRound` outlives an initiative swap */
export function runMechanicsOnce(
    participants: BattleParticipant[],
    id: string,
    ctx: AbilityRunContext
): AbilityRunResult | null {
    const actor = findParticipant(participants, id);

    if (!actor || actor.battleData.mechanicsTurnRound === ctx.round) return null;

    const abilities = turnMechanicsOf(actor);

    if (abilities.length === 0) return null;

    return runAbilityList(
        withBattleData(participants, id, { mechanicsTurnRound: ctx.round }),
        id,
        abilities,
        { type: 'turnStart', actorId: id },
        ctx
    );
}

/** The `turnStart` event of the actor, without the mechanics that already ran this round */
export function runTurnStartAbilities(
    participants: BattleParticipant[],
    id: string,
    ctx: AbilityRunContext
): AbilityRunResult {
    const event = { type: 'turnStart', actorId: id } as const;

    const actor = findParticipant(participants, id);

    if (!actor || turnMechanicsOf(actor).length === 0)
        return runAbilities(participants, event, ctx);

    if (actor.battleData.mechanicsTurnRound !== ctx.round)
        return runAbilities(
            withBattleData(participants, id, { mechanicsTurnRound: ctx.round }),
            event,
            ctx
        );

    const own = actor.battleData.resolvedAbilities;

    const result = runAbilities(
        withBattleData(participants, id, {
            resolvedAbilities: own?.filter((a) => !isTurnMechanic(a)),
        }),
        event,
        ctx
    );

    return {
        ...result,
        participants: withBattleData(result.participants, id, {
            resolvedAbilities: own,
        }),
    };
}
