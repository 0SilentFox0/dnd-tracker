import { textRef } from '@/lib/i18n/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    applyRawDamage,
    applyRawHeal,
} from '@/lib/utils/abilities/engine/effects/hp';
import { applyDamageToTarget } from '@/lib/utils/battle/attack/process/damage';
import {
    applyFlowDamage,
    fireNested,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import { healedEvent } from '@/lib/utils/battle/common/emit-events';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import {
    applySoakAfterHit,
    type SpellSoak,
} from '@/lib/utils/battle/spell/cast/soak';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface SpellHitPart {
    damage: number;
    damageType: string;
    perTurnSpent?: boolean;
    soak?: SpellSoak;
    note?: LogLine;
}

/** The damage parts one hit has dealt to one victim; HP is already off, the consequences wait for the last part */
export interface OpenSpellHit {
    before: BattleParticipant;
    crit: boolean;
    parts: SpellHitPart[];
}

function absorbSpellDamage(
    state: SpellCastState,
    id: string,
    damage: number
): void {
    const { flow, spell } = state;

    if (damage <= 0 || !spell.groupId) return;

    for (const f of findFlags(
        flow.ps,
        id,
        'spellAbsorb',
        state.actionModifiers[id]
    ).filter((x) => x.school === spell.groupId)) {
        const target = getP(flow, id);

        if (target.combatStats.currentHp <= 0) continue;

        const { participant, healed } = applyRawHeal(
            target,
            Math.floor((damage * f.percent) / 100),
            ruleSystemOf(flow.ctx.rules).combat.onRevived
        );

        if (healed <= 0) continue;

        put(flow, participant);
        flow.messages.push(
            textRef('battleActions.spell.absorb', {
                target: target.basicInfo.name,
                healed,
                spell: spell.name,
            })
        );
        fireNested(
            flow,
            healedEvent({
                actorId: target.basicInfo.id,
                targetId: id,
                amount: healed,
            })
        );
    }
}

export const reductionSpentThisHit = (
    state: SpellCastState,
    victimId: string
): boolean =>
    !!state.openHits?.get(victimId)?.parts.some((p) => p.perTurnSpent);

export function addSpellHitPart(
    state: SpellCastState,
    victim: BattleParticipant,
    part: SpellHitPart,
    crit: boolean
): void {
    const { id } = victim.basicInfo;

    state.openHits ??= new Map();

    const open = state.openHits.get(id) ?? { before: victim, crit, parts: [] };

    state.openHits.set(id, { ...open, parts: [...open.parts, part] });

    put(state.flow, applyRawDamage(victim, part.damage));
}

/** A share already taken off a guardian the spell hit too is no part of the guardian's own blow */
function countAsSettled(
    openHits: Map<string, OpenSpellHit>,
    { id, lost }: { id: string; lost: number },
    rules: Ruleset
): void {
    const open = openHits.get(id);

    if (open)
        openHits.set(id, {
            ...open,
            before: applyDamageToTarget(open.before, lost, rules),
        });
}

/** One blow per victim: downing, death saves, concentration and `damageTaken` see the total of the parts */
export function settleSpellHits(state: SpellCastState): void {
    const { flow, openHits } = state;

    if (!openHits) return;

    state.openHits = undefined;

    for (const [id, { before, crit, parts }] of openHits) {
        const damage = parts.reduce((sum, p) => sum + p.damage, 0);

        const damageTypes = [
            ...new Set(
                parts.filter((p) => p.damage > 0).map((p) => p.damageType)
            ),
        ];

        const guard = applyFlowDamage(
            flow,
            before,
            damage,
            crit,
            undefined,
            damageTypes,
            state.caster.basicInfo.id
        );

        if (guard) countAsSettled(openHits, guard, flow.ctx.rules);

        if (parts.some((p) => p.perTurnSpent))
            put(flow, markPerTurnSpent(getP(flow, id)));

        for (const p of parts) applySoakAfterHit(state, id, p.soak);

        absorbSpellDamage(state, id, damage);
        flow.messages.push(...parts.flatMap((p) => p.note ?? []));
    }
}
