import { restoreHeldBack } from './hold-back';
import type {
    AttackPhaseInput,
    AttackPhaseResult,
    PhaseCtx,
    PhaseState,
} from './phase-types';
import { type PhasePlan, planPhase } from './plan';
import { liveOf, strikeAt } from './strike';
import { dropLostStrikes } from './strike-back';
import { damageDiceCursor, damageFractions } from './strike-rolls';

import { AttackType } from '@/lib/constants/battle';
import {
    isActive,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import { activeEffectIds } from '@/lib/utils/battle/attack/consume-effects';
import { nextChainTarget } from '@/lib/utils/battle/attack/process/chain';
import { cleaveTargets } from '@/lib/utils/battle/attack/process/cleave';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { rewindable, rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export function runAttackPhase(input: AttackPhaseInput): AttackPhaseResult {
    const plan = planPhase(input);

    const sent = input.data.damageRolls;

    if (!plan.pooled || input.serverRolls || sent.length <= plan.slots.length)
        return runPhase(input, plan, sent).result;

    // the client rolls before the verdict, so dice of unconfirmed hits and crits are cut, not refused
    const rng = rewindable(rngOf(input));

    const rewind = rng.mark();

    const { diceUsed } = runPhase(
        { ...input, rng, crit: input.crit?.dry?.() },
        plan,
        sent
    );

    rewind();

    return runPhase({ ...input, rng }, plan, sent.slice(0, diceUsed)).result;
}

function runPhase(
    input: AttackPhaseInput,
    plan: PhasePlan,
    damageRolls: number[]
): { result: AttackPhaseResult; diceUsed: number } {
    const { request, targets, piercing, chain, cleavable } = plan;

    const { attacker, attack } = request;

    const initiativeOrder = input.battle.initiativeOrder;

    const rng = rngOf(input);

    const fractions = damageFractions(targets, attack, plan);

    const ctx: PhaseCtx = {
        input,
        request,
        rng,
        dice: damageDiceCursor(damageRolls, plan, rng),
        pooled: plan.pooled,
        expanded: plan.expanded,
        effectsBeforeVolley: activeEffectIds([attacker]),
    };

    const st: PhaseState = {
        order: initiativeOrder,
        attacker: { ...attacker },
        actions: [],
        summons: [],
        heldBack: [],
        strikes: [],
        sceneState: input.sceneState,
    };

    const isRanged = attackKindOf(attack.type) === AttackType.RANGED;

    let firstHit = false;

    for (let i = 0; i < targets.length; i++) {
        const result = strikeAt(ctx, st, targets[i], i, {
            serverRolled: i >= plan.serverRolledFrom,
            multiplier: targets.length > 1 ? fractions[i] : undefined,
            cover: isRanged && !(piercing && i > 0),
        });

        if (i === 0) firstHit = result.success;

        if (!isActive(st.attacker)) break;
    }

    if (chain && firstHit) runChain(ctx, st, targets[0], chain);

    if (cleavable && firstHit) runCleave(ctx, st, targets[0]);

    return {
        result: {
            finalInitiativeOrder: restoreHeldBack(
                dropLostStrikes(st.order, st.strikes, ctx.input.rules),
                attacker.basicInfo.id,
                st.heldBack
            ),
            allBattleActions: st.actions,
            summons: st.summons,
            sceneState: st.sceneState,
        },
        diceUsed: ctx.dice.used(),
    };
}

function runCleave(
    ctx: PhaseCtx,
    st: PhaseState,
    first: BattleParticipant
): void {
    const { attack } = ctx.request;

    const cleave = ruleSystemOf(ctx.input.rules).combat.attack?.masteries?.cleave(
        st.attacker,
        attack,
        ctx.input.battle.currentRound
    );

    if (!cleave || !isActive(st.attacker)) return;

    const [next] = cleaveTargets(
        ctx.input.map,
        st.order,
        st.attacker,
        liveOf(st, first),
        1
    );

    if (!next) return;

    st.attacker = cleave.spent;
    st.order = mergeParticipants(st.order, [cleave.spent]);

    strikeAt(ctx, st, next, 1, {
        serverRolled: true,
        cover: false,
        noAbilityMod: true,
    });
}

function runChain(
    ctx: PhaseCtx,
    st: PhaseState,
    first: BattleParticipant,
    chain: { jumps: number; percent: number }
): void {
    const { attack } = ctx.request;

    const hit = new Set([first.basicInfo.id]);

    let from = liveOf(st, first);

    for (let jump = 1; jump <= chain.jumps && isActive(st.attacker); jump++) {
        const next = nextChainTarget({
            map: ctx.input.map,
            order: st.order,
            attacker: st.attacker,
            attack,
            from,
            hit,
            rules: ctx.input.rules,
        });

        if (!next) break;

        const result = strikeAt(ctx, st, next, jump, {
            serverRolled: true,
            multiplier: chain.percent ** jump,
            cover: false,
        });

        result.battleAction.actionDetails.chainFromId = from.basicInfo.id;
        hit.add(next.basicInfo.id);

        if (!result.success) break;

        from = liveOf(st, next);
    }
}
