import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { isAdjacentOnMap } from '@/lib/utils/battle/grid/reach/adjacency';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

/** Hostile creatures adjacent to the caster take the condition just before the caster teleports away. */
export function applyDepartCondition(
    state: SpellCastState,
    condition: string
): void {
    const { flow } = state;

    const caster = findParticipant(flow.ps, state.caster.basicInfo.id);

    const spellMagic = state.spell.definition.casting?.magic;

    const tested = ruleSystemOf(flow.ctx.rules).magic.tested;

    if (!caster || !spellMagic || !tested) return;

    const ids = flow.ps
        .filter(
            (p) =>
                p.basicInfo.id !== caster.basicInfo.id &&
                isHostile(flow.ctx.map, caster, p) &&
                isAdjacentOnMap(flow.ctx.map, caster, p)
        )
        .map((p) => p.basicInfo.id);

    if (ids.length === 0) return;

    const r = tested.attribute(
        flow.ps,
        ids,
        { ...spellMagic, attribute: { condition, levels: 1, rounds: 1 } },
        flow.ctx.round,
        flow.ctx.rules,
        {
            sl: state.castMargin,
            casterId: caster.basicInfo.id,
            rng: state.rng,
            map: flow.ctx.map,
        }
    );

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
}
