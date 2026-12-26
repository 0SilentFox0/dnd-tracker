import { runAfterAttack } from './after-attack';
import { holdBackNewEffects } from './hold-back';
import type { PhaseCtx, PhaseState } from './phase-types';
import { strikeRoll } from './strike-rolls';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import { processAttack } from '@/lib/utils/battle/attack';
import { counterStrike } from '@/lib/utils/battle/attack/counter-strike';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit/dice';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { coverBetween, shotObstacle } from '@/lib/utils/battle/grid';
import { withLines } from '@/lib/utils/battle/log/lines';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import { rollDie } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    AfterAttackCtx,
    AfterAttackResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

interface StrikeOpts {
    serverRolled: boolean;
    multiplier?: number;
    cover: boolean;
    noAbilityMod?: boolean;
}

export const liveOf = (st: PhaseState, p: BattleParticipant) =>
    findParticipant(st.order, p.basicInfo.id) ?? p;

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

    const { dice: sides, secondDie } = ruleSystemOf(input.rules).combat;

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
        serverD20 || !secondDie
            ? undefined
            : (data.secondRolls?.[chosenAt] ??
              data.advantageRoll ??
              data.disadvantageRoll);

    return { strike, strikeDice, second };
}

export function strikeAt(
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
        opts.cover &&
        !!shotObstacle(input.map, st.order, st.attacker, victim);

    const attackResult = processAttack({
        attacker: st.attacker,
        target: victim,
        attack,
        d20Roll: strike.value,
        advantageRoll: second,
        disadvantageRoll: second,
        rollMode: data.rollMode,
        inspiration: !!data.rerollToken && i === 0,
        actionSpent: i > 0,
        secondary: data.secondary,
        damageRolls: strikeDice.rolls,
        allParticipants: st.order,
        currentRound: battle.currentRound,
        battleId,
        damageMultiplier: opts.multiplier,
        noAbilityMod: opts.noAbilityMod,
        obstacle,
        coverAc: coverAc || undefined,
        riders: i === 0 ? data.riders : undefined,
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

    st.sceneState = attackResult.sceneState ?? st.sceneState;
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
            sceneState: from?.sceneState ?? st.sceneState,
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
    st.sceneState = result.sceneState ?? st.sceneState;
    st.order = mergeParticipants(st.order, result.participants);
    st.attacker =
        findParticipant(
            result.participants,
            ctx.request.attacker.basicInfo.id
        ) ?? st.attacker;
    st.actions.push(...result.actions);
}
