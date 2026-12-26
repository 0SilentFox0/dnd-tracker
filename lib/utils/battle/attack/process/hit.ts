import {
    abilityDamageRows,
    type AbilityHit,
    withAbilityDamage,
} from './ability-hit';
import { computeHitDamage, type ComputeHitDamageResult } from './compute';
import { applyDamageToTarget } from './damage';
import { applyFireWave } from './fire-wave';
import { splitGuardedDamage } from './guard';
import { applyVampirism } from './hit-effects';
import { applyHitRiders } from './hit-rider';
import { castHitSpell } from './hit-spell';
import { applyThorns } from './thorns';

import { textRef } from '@/lib/i18n/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type {
    StaticEffect,
    StrikeRiderEffect,
} from '@/lib/utils/abilities/schema';
import { eventRollMode } from '@/lib/utils/battle/attack/event-roll-mode';
import { attackSourceOf } from '@/lib/utils/battle/attack/source';
import {
    type ActionFlow,
    applyFlowDamage,
    fire,
    getP,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface ResolveHitParams {
    flow: ActionFlow;
    attackerId: string;
    targetId: string;
    attack: BattleAttack;
    damageRolls: number[];
    attackRoll: AttackRollResult;
    damageMultiplier?: number;
    currentRound: number;
    actionModifiers?: StaticEffect[];
    bonusPercent?: number;
    bonusLabel?: LogLine;
    offTurn?: boolean;
    obstacle?: boolean;
    noAbilityMod?: boolean;
    hitSpells?: ReadonlyMap<string, CastableSpell>;
    battleId: string;
    riders?: StrikeRiderEffect[];
}

export function resolveHit(p: ResolveHitParams): {
    hitDamage: ComputeHitDamageResult;
    vampirismHeal: number;
} {
    const { flow, attackerId, targetId, attack } = p;

    const targetHpBefore = getP(flow, targetId).combatStats.currentHp;

    const hitDamage = computeHitDamage({
        map: flow.ctx.map,
        attacker: getP(flow, attackerId),
        target: getP(flow, targetId),
        attack,
        damageRolls: p.damageRolls,
        allParticipants: flow.ps,
        attackRoll: p.attackRoll,
        damageMultiplier: p.damageMultiplier,
        currentRound: p.currentRound,
        actionModifiers: p.actionModifiers,
        bonusPercent: p.bonusPercent,
        bonusLabel: p.bonusLabel,
        offTurn: p.offTurn,
        obstacle: p.obstacle,
        noAbilityMod: p.noAbilityMod,
        rng: flow.ctx.rng,
        rules: flow.ctx.rules,
    });

    put(flow, hitDamage.updatedAttacker);
    put(flow, hitDamage.updatedTarget);

    const { tempHpBefore } = landDamage(p, hitDamage);

    applyThorns(flow, { attackerId, targetId, attack, tempHpBefore });

    const abilityHit = runHitTriggers(p, hitDamage, targetHpBefore);

    applyFireWave(flow, attackerId, targetId, hitDamage.totalFinalDamage);
    castHitSpells(p);

    const vampirism = applyVampirism(
        flow.ps,
        attackerId,
        hitDamage.totalFinalDamage,
        attack.type,
        flow.ctx.rules
    );

    if (vampirism.updatedAttacker) put(flow, vampirism.updatedAttacker);

    return {
        hitDamage: abilityHit
            ? withAbilityDamage(hitDamage, abilityHit)
            : hitDamage,
        vampirismHeal: vampirism.vampirismHeal,
    };
}

/** Damage and follow-ups of the hit itself: on the target, on the guardian who takes a share of it, or on the redirect. */
function landDamage(
    p: ResolveHitParams,
    hitDamage: ComputeHitDamageResult
): { tempHpBefore: number } {
    const { flow, attackerId, targetId } = p;

    if (!hitDamage.redirectTo) applyAfterHit(p, hitDamage, targetId);

    const guarded = hitDamage.redirectTo
        ? {
              targetDamage: 0,
              guardianId: hitDamage.redirectTo,
              guardianDamage: hitDamage.totalFinalDamage,
          }
        : splitGuardedDamage(flow.ps, targetId, hitDamage.totalFinalDamage);

    const { tempHp } = getP(flow, targetId).combatStats;

    if (!hitDamage.redirectTo) damageOne(p, targetId, guarded.targetDamage);

    if (hitDamage.perTurnSpent)
        put(flow, markPerTurnSpent(getP(flow, targetId)));

    if (guarded.guardianId) {
        const { guardianId, guardianDamage } = guarded;

        const guardian = getP(flow, guardianId).basicInfo.name;

        damageOne(p, guardianId, guardianDamage);

        if (hitDamage.redirectTo || guardianDamage > 0)
            applyAfterHit(p, hitDamage, guardianId);

        flow.messages.push(
            textRef('battleLog.attack.guard', {
                guardian,
                damage: guardianDamage,
                target: getP(flow, targetId).basicInfo.name,
            })
        );
        settleDowned(flow, guardianId, attackerId);
    }

    settleDowned(flow, targetId, attackerId);

    return { tempHpBefore: tempHp };
}

function damageOne(p: ResolveHitParams, id: string, damage: number): void {
    const { flow, attackRoll } = p;

    const before = getP(flow, id);

    put(flow, applyDamageToTarget(before, damage, flow.ctx.rules));
    applyFlowDamage(
        flow,
        before,
        damage,
        attackRoll.isCritical,
        attackRoll.location,
        p.attack.damageType,
        p.attackerId,
        true
    );
}

function applyAfterHit(
    { flow, currentRound }: ResolveHitParams,
    { afterHit }: ComputeHitDamageResult,
    id: string
): void {
    if (!afterHit) return;

    const applied = afterHit(getP(flow, id), currentRound);

    put(flow, applied.participant);
    flow.messages.push(applied.message);
}

/** The `hit` event, riders and masteries; returns what they took from the target on top of the hit. */
function runHitTriggers(
    p: ResolveHitParams,
    hitDamage: ComputeHitDamageResult,
    targetHpBefore: number
): AbilityHit | null {
    const { flow, attackerId, targetId, attack } = p;

    const crit = p.attackRoll.isCritical;

    const { attack: attackHooks } = ruleSystemOf(flow.ctx.rules).combat;

    const hpBefore = getP(flow, targetId).combatStats.currentHp;

    const messagesBefore = flow.messages.length;

    const riders = p.riders?.length
        ? attackHooks?.hitRiders?.({
              attacker: getP(flow, attackerId),
              round: p.currentRound,
              effects: p.riders,
          })
        : undefined;

    const forgo = riders?.dice ?? 0;

    const { fired } = fire(flow, {
        type: 'hit',
        actorId: attackerId,
        targetId,
        attackKind: attackKindOf(attack.type),
        ...attackSourceOf(attack),
        damage: Math.min(
            hitDamage.resistanceResult.finalDamage,
            hitDamage.totalFinalDamage
        ),
        ...eventRollMode(p.attackRoll),
        ...(forgo > 0 && { cunningDice: forgo }),
        crit,
        damageType: attack.damageType,
        ...hitTraits(attack),
        targetHpBefore,
    });

    applyHitRiders(flow, { attackerId, targetId, attack, crit });

    if (riders?.apply(flow, targetId, fired))
        settleDowned(flow, targetId, attackerId);

    attackHooks?.masteries?.onStrike({
        flow,
        attackerId,
        targetId,
        attack,
        hit: true,
    });

    const target = getP(flow, targetId);

    const damage = hpBefore - target.combatStats.currentHp;

    return damage > 0
        ? {
              damage,
              rows: abilityDamageRows(
                  flow.messages.slice(messagesBefore),
                  target.basicInfo.name,
                  damage
              ),
          }
        : null;
}

function castHitSpells(p: ResolveHitParams): void {
    const { flow, attackerId, targetId } = p;

    if (!p.hitSpells?.size || !isActive(getP(flow, targetId))) return;

    const cast = castHitSpell({
        attacker: getP(flow, attackerId),
        targetId,
        participants: flow.ps,
        spells: p.hitSpells,
        round: p.currentRound,
        battleId: p.battleId,
        attackKind: attackKindOf(p.attack.type),
        map: flow.ctx.map,
        rng: flow.ctx.rng,
        rules: flow.ctx.rules,
    });

    flow.ps = cast.participants;
    flow.messages.push(...cast.messages);

    if (cast.castId)
        flow.ctx = {
            ...flow.ctx,
            ownCasts: [...(flow.ctx.ownCasts ?? []), cast.castId],
        };
}

// the default melee attack is the unarmed strike
const hitTraits = (attack: { id?: string; traits?: string[] }) => {
    const traits = [
        ...(attack.traits ?? []),
        ...(attack.id === 'default-melee' ? ['unarmed'] : []),
    ];

    return traits.length ? { attackTraits: traits } : {};
};
