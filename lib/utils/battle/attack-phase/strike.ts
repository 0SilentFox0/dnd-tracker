import { afterStrike } from './after-strike';
import { holdBackNewEffects } from './hold-back';
import type { PhaseCtx, PhaseState } from './phase-types';
import { strikeRoll } from './strike-rolls';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import type { StrikeBackRequest } from '@/lib/utils/abilities/engine/core/types';
import { processAttack } from '@/lib/utils/battle/attack';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit/dice';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { coverBetween, shotObstacle } from '@/lib/utils/battle/grid';
import { withLines } from '@/lib/utils/battle/log/lines';
import type { ProcessAttackResult } from '@/lib/utils/battle/types/attack-process';
import { rollDie } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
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

    const requests: StrikeBackRequest[] = [];

    const orderBefore = st.order;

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
        onStrikeBack: (r) => requests.push(r),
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

    afterStrike(ctx, st, {
        target,
        defenderBefore: victim,
        orderBefore,
        first: i === 0,
        attackResult,
        requests,
    });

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
