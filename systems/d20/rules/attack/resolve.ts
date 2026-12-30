import { d20MissileBlocked } from './missile';
import { calculateAttackRoll, type D20AttackRoll } from './roll';

import {
    type AttackRollResult,
    findFlags,
    getEffectiveArmorClass,
    textRef,
} from '@/lib/utils/battle/kit';
import { rollDie } from '@/lib/utils/common/dice';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { autoCritsAdjacent } from '@/lib/utils/systems-kit/battle';
import { cancelCritIfImmune } from '@/lib/utils/systems-kit/battle';
import { adjustAttackRoll } from '@/systems/_shared/rules/d20roll/roll-mods';
import type { LogLine, TextRef } from '@/types/text';

const rollMode = (second: NonNullable<AttackRollResult['secondRoll']>) =>
    textRef(
        second.mode === 'advantage'
            ? 'battleLog.roll.advantage'
            : 'battleLog.roll.disadvantage'
    );

function resolveOffTurn(ctx: ResolveAttackCtx, noun: TextRef): ResolvedAttack {
    const { attacker, target, attack, participants, rng } = ctx;

    const first = ctx.manualRoll ?? rollDie(20, rng);

    const second =
        ctx.roll?.advantage ?? ctx.roll?.disadvantage ?? rollDie(20, rng);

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

    if (d20MissileBlocked(ctx))
        return missileStopped(ctx, roll, targetAC, lines);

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

    const crit = isHit ? applyCritRules(ctx, roll) : { roll, lines: [] };

    return {
        isHit,
        attackRoll: crit.roll,
        defenseValue: targetAC,
        lines: [...lines, ...crit.lines],
        uses: adjusted.uses,
    };
}

const missileStopped = (
    { attacker, target }: ResolveAttackCtx,
    roll: AttackRollResult,
    targetAC: number,
    lines: LogLine[]
): ResolvedAttack => ({
    isHit: false,
    attackRoll: roll,
    defenseValue: targetAC,
    lines: [
        ...lines,
        textRef('battleD20.missileBlocked', {
            name: attacker.basicInfo.name,
            target: target.basicInfo.name,
        }),
    ],
    uses: [],
});

const secondRollLine = (rolled: D20AttackRoll): LogLine[] => {
    const second = rolled.secondRoll;

    if (!second) return [];

    return [
        textRef('battleLog.roll.second', {
            mode: rollMode(second),
            manual: second.manual ? textRef('battleLog.roll.manualTag') : '',
            value: second.value,
            server: second.serverRolled
                ? textRef('battleLog.roll.serverTag')
                : '',
            chosen: rolled.chosenD20,
        }),
    ];
};

function spendRider(
    ctx: ResolveAttackCtx,
    rolled: AttackRollResult,
    targetAC: number
): LogLine[] {
    const rider = ctx.crit?.rider?.({
        holder: ctx.attacker,
        kind: 'attack',
        total: rolled.totalAttackValue,
        needed: targetAC,
        targetId: ctx.target.basicInfo.id,
    });

    if (!rider) return [];

    rolled.totalAttackValue += rider.bonus;
    rolled.riderBonus = rider.bonus;

    return [
        textRef('battleD20.rider.spent', {
            die: rider.die,
            bonus: rider.bonus,
            total: rolled.totalAttackValue,
        }),
    ];
}

function applyCritRules(
    ctx: ResolveAttackCtx,
    rolled: AttackRollResult
): { roll: AttackRollResult; lines: LogLine[] } {
    const { attacker, target, attack, participants, modifiers = {} } = ctx;

    const targetId = target.basicInfo.id;

    const lines: LogLine[] = [];

    const adjacentCrit =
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

    const immune = cancelCritIfImmune(
        critRoll,
        participants,
        targetId,
        modifiers[targetId]
    );

    if (immune.cancelled) lines.push(textRef('battleLog.crit.cancelled'));

    return { roll: immune.roll, lines };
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

    const lines = secondRollLine(rolled);

    const targetAC = getEffectiveArmorClass(
        target,
        participants,
        modifiers[targetId]
    );

    if (d20MissileBlocked(ctx))
        return missileStopped(ctx, rolled, targetAC, lines);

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

    if (missed) lines.push(...spendRider(ctx, rolled, targetAC));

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

    if (!isHit)
        return {
            isHit,
            attackRoll: rolled,
            defenseValue: targetAC,
            lines,
            uses: adjusted.uses,
        };

    const crit = applyCritRules(ctx, rolled);

    return {
        isHit,
        attackRoll: crit.roll,
        defenseValue: targetAC,
        lines: [...lines, ...crit.lines],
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
