import {
    findParticipant,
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
import { syncMapAuras } from '@/lib/utils/abilities/engine/effects/map-auras';
import { placeParticipants } from '@/lib/utils/battle/grid/placement/placement';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export { losesTurn } from '@/lib/utils/battle/turn/free-turn';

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

/** Auras as the positions stand now, so a turn check reads today's number and not the one of the last action */
export const freshAuras = (
    participants: BattleParticipant[],
    map: BattleMapConfig
): BattleParticipant[] =>
    syncMapAuras(placeParticipants(map, participants), map);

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
        withBattleData(
            ctx.map ? freshAuras(participants, ctx.map) : participants,
            id,
            { mechanicsTurnRound: ctx.round }
        ),
        id,
        abilities,
        { type: 'turnStart', actorId: id },
        ctx
    );
}

/** The `turnStart` event of the actor: everyone's abilities first, then the mechanics not yet run this round */
export function runTurnStartAbilities(
    participants: BattleParticipant[],
    id: string,
    ctx: AbilityRunContext
): AbilityRunResult {
    const event = { type: 'turnStart', actorId: id } as const;

    const actor = findParticipant(participants, id);

    if (!actor || turnMechanicsOf(actor).length === 0)
        return runAbilities(participants, event, ctx);

    const own = actor.battleData.resolvedAbilities;

    const first = runAbilities(
        withBattleData(participants, id, {
            resolvedAbilities: own?.filter((a) => !isTurnMechanic(a)),
        }),
        event,
        ctx
    );

    const rest = withBattleData(first.participants, id, {
        resolvedAbilities: own,
    });

    const second = runMechanicsOnce(rest, id, ctx);

    if (!second) return { ...first, participants: rest };

    return {
        participants: second.participants,
        messages: [...first.messages, ...second.messages],
        actionModifiers: mergeModifiers(
            first.actionModifiers,
            second.actionModifiers
        ),
        fired: [...first.fired, ...second.fired],
        summons: [...first.summons, ...second.summons],
    };
}

function mergeModifiers(
    a: AbilityRunResult['actionModifiers'],
    b: AbilityRunResult['actionModifiers']
): AbilityRunResult['actionModifiers'] {
    const out = { ...a };

    for (const [id, effects] of Object.entries(b))
        out[id] = [...(out[id] ?? []), ...effects];

    return out;
}
