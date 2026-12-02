import { calculateAttackRoll } from './roll';

import { autoCritsAdjacent } from '@/lib/utils/battle/attack/adjacent-crit';
import { cancelCritIfImmune } from '@/lib/utils/battle/attack/crit-immunity';
import { findFlags,textRef } from '@/lib/utils/battle/kit';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import { rollDie } from '@/lib/utils/common/dice';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { adjustAttackRoll } from '@/systems/d20/rules/dice/roll-mods';
import type { LogLine, TextRef } from '@/types/text';

const rollMode = (second: NonNullable<AttackRollResult['secondRoll']>) =>
    textRef(
        second.mode === 'advantage'
            ? 'battleLog.roll.advantage'
            : 'battleLog.roll.disadvantage'
    );

function resolveOffTurn(ctx: ResolveAttackCtx, noun: TextRef): ResolvedAttack {
    const { attacker, target, attack, participants, rng } = ctx;

    const first = rollDie(20, rng);

    const second = rollDie(20, rng);

    const roll = calculateAttackRoll(attacker, attack, first, second, second, {
        participants,
        targetId: target.basicInfo.id,
        rng,
        rules: ctx.rules,
        map: ctx.map,
        crit: ctx.crit,
    });

    const lines: LogLine[] = roll.secondRoll
        ? [
              textRef('battleLog.offTurn.second', {
                  noun,
                  mode: rollMode(roll.secondRoll),
                  value: roll.secondRoll.value,
              }),
          ]
        : [];

    const targetAC = getEffectiveArmorClass(target, participants);

    const guaranteedHit =
        findFlags(participants, attacker.basicInfo.id, 'guaranteedHit').length >
        0;

    const adjusted = adjustAttackRoll({
        participants,
        holder: attacker,
        targetId: target.basicInfo.id,
        attack,
        natural: roll.chosenD20,
        total: roll.totalAttackValue,
        needed: targetAC,
        locked: roll.isCritical || roll.isCriticalFail || guaranteedHit,
        rng,
        round: ctx.round,
        map: ctx.map,
        rules: ctx.rules,
    });

    roll.totalAttackValue = adjusted.total;
    lines.push(...adjusted.lines);

    const isHit =
        !roll.isCriticalFail &&
        (roll.isCritical || guaranteedHit || adjusted.success);

    return {
        isHit,
        attackRoll: roll,
        defenseValue: targetAC,
        lines,
        uses: adjusted.uses,
    };
}

export function resolveD20Attack(ctx: ResolveAttackCtx): ResolvedAttack {
    if (ctx.offTurn) return resolveOffTurn(ctx, ctx.offTurn.noun);

    const { attacker, target, attack, participants, rng, modifiers = {} } = ctx;

    const attackerId = attacker.basicInfo.id;

    const targetId = target.basicInfo.id;

    const rolled = calculateAttackRoll(
        attacker,
        attack,
        ctx.manualRoll ?? rollDie(20, rng),
        ctx.roll?.advantage,
        ctx.roll?.disadvantage,
        {
            participants,
            extra: modifiers[attackerId],
            targetId,
            targetExtra: modifiers[targetId],
            rng,
            manualMode: ctx.roll?.mode,
            rules: ctx.rules,
            map: ctx.map,
            inspiration: ctx.roll?.inspiration,
            crit: ctx.crit,
        }
    );

    const lines: LogLine[] = [];

    const second = rolled.secondRoll;

    if (second) {
        lines.push(
            textRef('battleLog.roll.second', {
                mode: rollMode(second),
                manual: second.manual
                    ? textRef('battleLog.roll.manualTag')
                    : '',
                value: second.value,
                server: second.serverRolled
                    ? textRef('battleLog.roll.serverTag')
                    : '',
                chosen: rolled.chosenD20,
            })
        );
    }

    const targetAC = getEffectiveArmorClass(
        target,
        participants,
        modifiers[targetId]
    );

    const guaranteedHit =
        findFlags(
            participants,
            attackerId,
            'guaranteedHit',
            modifiers[attackerId]
        ).length > 0;

    const missed =
        !rolled.isCriticalFail &&
        !rolled.isCritical &&
        !guaranteedHit &&
        rolled.totalAttackValue < targetAC;

    const rider = missed
        ? ctx.crit?.rider?.({
              holder: attacker,
              kind: 'attack',
              total: rolled.totalAttackValue,
              needed: targetAC,
              targetId,
          })
        : undefined;

    if (rider) {
        rolled.totalAttackValue += rider.bonus;
        rolled.riderBonus = rider.bonus;
        lines.push(
            textRef('battleD20.rider.spent', {
                die: rider.die,
                bonus: rider.bonus,
                total: rolled.totalAttackValue,
            })
        );
    }

    const adjusted = adjustAttackRoll({
        participants,
        holder: attacker,
        targetId,
        attack,
        natural: rolled.chosenD20,
        total: rolled.totalAttackValue,
        needed: targetAC,
        locked: rolled.isCritical || rolled.isCriticalFail || guaranteedHit,
        rng,
        round: ctx.round,
        map: ctx.map,
        rules: ctx.rules,
    });

    rolled.totalAttackValue = adjusted.total;
    lines.push(...adjusted.lines);

    const isHit =
        !rolled.isCriticalFail &&
        (rolled.isCritical || guaranteedHit || adjusted.success);

    const adjacentCrit =
        isHit &&
        !rolled.isCritical &&
        autoCritsAdjacent({
            participants,
            attacker,
            target,
            attack,
            map: ctx.map,
            targetExtra: modifiers[targetId],
        });

    const critRoll = adjacentCrit ? { ...rolled, isCritical: true } : rolled;

    if (adjacentCrit) lines.push(textRef('battleLog.crit.adjacent'));

    const immune = isHit
        ? cancelCritIfImmune(
              critRoll,
              participants,
              targetId,
              modifiers[targetId]
          )
        : { roll: critRoll, cancelled: false };

    if (immune.cancelled) lines.push(textRef('battleLog.crit.cancelled'));

    return {
        isHit,
        attackRoll: immune.roll,
        defenseValue: targetAC,
        lines,
        uses: adjusted.uses,
    };
}

export function d20AbortedRoll(ctx: ResolveAttackCtx): AttackRollResult {
    const d20Roll = ctx.manualRoll ?? rollDie(20, ctx.rng);

    return calculateAttackRoll(
        ctx.attacker,
        ctx.attack,
        d20Roll,
        ctx.roll?.advantage,
        ctx.roll?.disadvantage,
        {
            participants: ctx.participants,
            rng: ctx.rng,
            manualMode: ctx.roll?.mode,
            rules: ctx.rules,
            map: ctx.map,
            inspiration: ctx.roll?.inspiration,
        }
    );
}
