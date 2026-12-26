import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { feetToCells } from '@/lib/utils/battle/grid/areas/template';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import {
    moveSelfOf,
    moveSummonOf,
    teleportSelfOf,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { applyDepartCondition } from '@/lib/utils/battle/spell/cast/movement/depart-condition';
import {
    moveAdjacent,
    moveToAimEnd,
    teleportTo,
} from '@/lib/utils/battle/spell/cast/movement/move-self';
import { moveSummon } from '@/lib/utils/battle/spell/cast/movement/move-summon';
import { castTeleportFeet } from '@/lib/utils/battle/spell/cast/movement/teleport-feet';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

/** Moves the spell makes: the summoned object, the caster's step or dash, the caster's teleport. */
export function applyCastMovement(
    state: SpellCastState,
    params: CastSpellParams,
    effects: SpellEffect[]
): void {
    const summonMove = moveSummonOf(effects);

    if (summonMove?.kind === 'moveSummon' && !params.dryRun)
        moveSummon({
            flow: state.flow,
            casterId: state.caster.basicInfo.id,
            spell: state.spell,
            feet: summonMove.feet,
            aim: params.aim,
        });

    moveCaster(state, params, effects);

    if (!params.dryRun) teleportCaster(state, params, effects);
}

function moveCaster(
    { flow, caster, spell, targetIds }: SpellCastState,
    { aim }: CastSpellParams,
    effects: SpellEffect[]
): void {
    const { map, rules } = flow.ctx;

    const casterId = caster.basicInfo.id;

    const moveSelf = moveSelfOf(effects);

    if (!moveSelf || (moveSelf.to !== 'aimEnd' && !targetIds[0])) return;

    const moved =
        moveSelf.to === 'aimEnd'
            ? moveToAimEnd(
                  map,
                  flow.ps,
                  casterId,
                  aim,
                  spell.definition.targeting,
                  rules
              )
            : moveAdjacent(map, flow.ps, casterId, targetIds[0]);

    flow.ps = moved.participants;

    if (moved.message) flow.messages.push(moved.message);
}

function teleportCaster(
    state: SpellCastState,
    params: CastSpellParams,
    effects: SpellEffect[]
): void {
    const teleport = teleportSelfOf(effects);

    if (!teleport) return;

    const { flow } = state;

    const { map, rules, rng, round } = flow.ctx;

    const casterId = state.caster.basicInfo.id;

    const caster = findParticipant(flow.ps, casterId);

    const candidate = params.passengerId
        ? findParticipant(flow.ps, params.passengerId)
        : undefined;

    const passengerId =
        teleport.passenger &&
        candidate &&
        caster &&
        candidate.basicInfo.id !== casterId &&
        !isHostile(map, caster, candidate)
            ? candidate.basicInfo.id
            : undefined;

    if (teleport.departCondition)
        applyDepartCondition(state, teleport.departCondition);

    const feet = castTeleportFeet(teleport, caster, state.castMargin ?? 0);

    const teleported = teleportTo(map, flow.ps, casterId, params.aim, {
        ...(feet !== undefined && { maxCells: feetToCells(feet, rules) }),
        ...(passengerId && { passengerId }),
        gate: { rules, rng, round },
    });

    flow.ps = teleported.participants;

    if (teleported.message) flow.messages.push(teleported.message);
}
