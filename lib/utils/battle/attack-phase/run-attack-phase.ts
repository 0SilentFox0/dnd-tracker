import { runAfterAttack } from './after-attack';
import { holdBackNewEffects, restoreHeldBack } from './hold-back';
import { type PhasePlan, type PhasePlanInput, planPhase } from './plan';
import { damageDiceCursor, damageFractions, strikeRoll } from './strike-rolls';

import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isActive,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import type {
    Rng,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import { processAttack } from '@/lib/utils/battle/attack';
import { activeEffectIds } from '@/lib/utils/battle/attack/consume-effects';
import { counterStrike } from '@/lib/utils/battle/attack/counter-strike';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit-dice';
import { nextChainTarget } from '@/lib/utils/battle/attack/process/chain';
import { cleaveTargets } from '@/lib/utils/battle/attack/process/cleave';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { coverBetween, lineOfFire } from '@/lib/utils/battle/grid';
import { withLines } from '@/lib/utils/battle/log/lines';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { rollDie } from '@/lib/utils/common/dice';
import { rewindable, rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    AfterAttackCtx,
    AfterAttackResult,
} from '@/lib/utils/rules/systems/types';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';

export type AttackPhaseInput = PhasePlanInput & {
    battleId: string;
    rng?: Rng;
    serverRolls?: boolean;
    crit?: CritPicker;
    hitSpells?: ReadonlyMap<string, CastableSpell>;
    sceneState?: SystemSlot;
};

export type AttackPhaseResult = {
    finalInitiativeOrder: BattleParticipant[];
    allBattleActions: BattleAction[];
    summons: SummonRequest[];
    sceneState?: SystemSlot;
};

interface PhaseCtx {
    input: AttackPhaseInput;
    request: PhasePlan['request'];
    rng: Rng;
    dice: ReturnType<typeof damageDiceCursor>;
    pooled: boolean;
    expanded: boolean;
    effectsBeforeVolley: ReturnType<typeof activeEffectIds>;
}

interface PhaseState {
    order: BattleParticipant[];
    attacker: BattleParticipant;
    actions: BattleAction[];
    summons: SummonRequest[];
    heldBack: ActiveEffect[];
    sceneState?: SystemSlot;
}

interface StrikeOpts {
    serverRolled: boolean;
    multiplier?: number;
    cover: boolean;
    noAbilityMod?: boolean;
}

const liveOf = (st: PhaseState, p: BattleParticipant) =>
    findParticipant(st.order, p.basicInfo.id) ?? p;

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
                st.order,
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

function rollStrike(
    ctx: PhaseCtx,
    target: BattleParticipant,
    i: number,
    opts: StrikeOpts
) {
    const { input, request, rng } = ctx;

    const { data } = input;

    const { attacker, attack, chosenTargets } = request;

    const chosenAt = ctx.expanded
        ? chosenTargets.findIndex((t) => t.basicInfo.id === target.basicInfo.id)
        : i;

    const sides = ruleSystemOf(input.rules).combat.dice;

    const serverD20 = input.serverRolls || opts.serverRolled || data.serverRoll;

    const strike = serverD20
        ? { value: rollDie(sides, rng), serverRolled: true }
        : strikeRoll(
              data,
              request,
              { index: i, chosenAt, expanded: ctx.expanded },
              rng,
              sides
          );

    const serverDamage = input.serverRolls
        ? damageDiceSlots(attacker, attack, input.rules).map((sides) =>
              rollDie(sides, rng)
          )
        : null;

    const strikeDice = serverDamage
        ? { rolls: serverDamage, serverRolled: serverDamage }
        : ctx.dice.next();

    const second =
        serverD20 || sides !== 20
            ? undefined
            : (data.secondRolls?.[chosenAt] ??
              data.advantageRoll ??
              data.disadvantageRoll);

    return { strike, strikeDice, second };
}

function strikeAt(
    ctx: PhaseCtx,
    st: PhaseState,
    target: BattleParticipant,
    i: number,
    opts: StrikeOpts
): ProcessAttackResult {
    const { input, request, rng } = ctx;

    const { data, battle, battleId } = input;

    const { attack } = request;

    const { strike, strikeDice, second } = rollStrike(ctx, target, i, opts);

    const victim = liveOf(st, target);

    const coverAc = coverBetween(input.map, st.attacker, victim);

    const obstacle =
        !coverAc &&
        opts.cover &&
        lineOfFire(input.map, st.order, st.attacker, victim).blocked;

    const attackResult = processAttack({
        attacker: st.attacker,
        target: victim,
        attack,
        d20Roll: strike.value,
        advantageRoll: second,
        disadvantageRoll: second,
        rollMode: data.rollMode,
        inspiration: !!data.useInspiration && i === 0,
        actionSpent: i > 0,
        offHand: data.offHand,
        damageRolls: strikeDice.rolls,
        allParticipants: st.order,
        currentRound: battle.currentRound,
        battleId,
        damageMultiplier: opts.multiplier,
        noAbilityMod: opts.noAbilityMod,
        obstacle,
        coverAc: coverAc || undefined,
        cunningStrike: i === 0 ? data.cunningStrike : undefined,
        system: i === 0 ? data.system : undefined,
        map: input.map,
        rules: input.rules,
        hitSpells: input.hitSpells,
        sceneState: st.sceneState,
        rng,
        crit: input.crit,
        recordDice: true,
        serverRolled: {
            d20: strike.serverRolled,
            ...(strikeDice.serverRolled && {
                damageFrom:
                    strikeDice.rolls.length - strikeDice.serverRolled.length,
            }),
        },
    });

    // the client rolls no dice for the targets the server adds to a shared pool
    if (attackResult.success && !(ctx.pooled && opts.serverRolled))
        ctx.dice.hit(
            critDoublesDice(input.rules, !!attackResult.attackRoll?.isCritical)
        );

    st.sceneState = attackResult.sceneState;
    st.order = mergeParticipants(
        st.order,
        attackResult.allParticipantsUpdated ?? []
    );
    st.attacker = attackResult.attackerUpdated;
    st.summons.push(...attackResult.summons);

    if (strikeDice.serverRolled && attackResult.success) {
        attackResult.battleAction = withLines(attackResult.battleAction, [
            textRef('battleLog.attack.serverDamageDice', {
                rolls: strikeDice.serverRolled.join(', '),
            }),
        ]);
    }

    st.actions.push(attackResult.battleAction);

    const after = runAfterAttack(
        ruleSystemOf(input.rules).combat.afterAttack ?? [],
        {
            participants: st.order,
            attackerId: ctx.request.attacker.basicInfo.id,
            defenderId: target.basicInfo.id,
            defenderBefore: victim,
            criticalEffect: attackResult.criticalEffectApplied,
            first: i === 0,
            round: input.battle.currentRound,
            rules: input.rules,
            sceneState: st.sceneState,
            critFail: attackResult.attackRoll?.isCriticalFail,
            counterStrike: counterStrikeOf(ctx, st, target, attackResult),
        }
    );

    if (after) applyAfter(ctx, st, after);

    const held = holdBackNewEffects(
        st.order,
        st.attacker,
        ctx.effectsBeforeVolley
    );

    st.order = held.order;
    st.attacker = held.attacker;
    st.heldBack.push(...held.held);

    return attackResult;
}

function counterStrikeOf(
    ctx: PhaseCtx,
    st: PhaseState,
    target: BattleParticipant,
    attackResult: ProcessAttackResult
): AfterAttackCtx['counterStrike'] {
    const { input, request, rng } = ctx;

    return (provoked, from) => {
        const answer = counterStrike({
            participants: from?.participants ?? st.order,
            attackerId: request.attacker.basicInfo.id,
            defenderId: target.basicInfo.id,
            attack: request.attack,
            criticalEffect: attackResult.criticalEffectApplied,
            provoked,
            round: input.battle.currentRound,
            battleId: input.battleId,
            rng,
            crit: input.crit,
            map: input.map,
            rules: input.rules,
            sceneState: from ? from.sceneState : st.sceneState,
        });

        return (
            answer && {
                participants: answer.participants,
                actions: [answer.battleAction],
                sceneState: answer.sceneState,
            }
        );
    };
}

function applyAfter(
    ctx: PhaseCtx,
    st: PhaseState,
    result: AfterAttackResult
): void {
    st.sceneState = result.sceneState;
    st.order = mergeParticipants(st.order, result.participants);
    st.attacker =
        findParticipant(
            result.participants,
            ctx.request.attacker.basicInfo.id
        ) ?? st.attacker;
    st.actions.push(...result.actions);
}
