import { computeHitDamage, type ComputeHitDamageResult } from './compute';
import { applyDamageToTarget } from './damage';
import { fireWaveVictims } from './fire-wave';
import { splitGuardedDamage } from './guard';
import { applyVampirism } from './hit-effects';
import { applyHitRiders } from './hit-rider';
import { castHitSpell } from './hit-spell';
import { applyThorns } from './thorns';

import { textRef } from '@/lib/i18n/text-ref';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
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
import { dealResistedHits } from '@/lib/utils/battle/damage/resisted-ability-damage';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack } from '@/types/battle';
import type { DamageRow } from '@/types/battle-actions';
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
    cunningStrike?: StrikeRiderEffect[];
}

export function resolveHit(p: ResolveHitParams): {
    hitDamage: ComputeHitDamageResult;
    vampirismHeal: number;
} {
    const { flow, attackerId, targetId, attack } = p;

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

    if (hitDamage.afterHit && !hitDamage.redirectTo) {
        const applied = hitDamage.afterHit(
            getP(flow, targetId),
            p.currentRound
        );

        put(flow, applied.participant);
        flow.messages.push(applied.message);
    }

    const guarded = hitDamage.redirectTo
        ? {
              targetDamage: 0,
              guardianId: hitDamage.redirectTo,
              guardianDamage: hitDamage.totalFinalDamage,
          }
        : splitGuardedDamage(flow.ps, targetId, hitDamage.totalFinalDamage);

    const targetBefore = getP(flow, targetId);

    if (!hitDamage.redirectTo) {
        put(flow, applyDamageToTarget(
            targetBefore,
            guarded.targetDamage,
            flow.ctx.rules
        ));
        applyFlowDamage(
            flow,
            targetBefore,
            guarded.targetDamage,
            p.attackRoll.isCritical,
            p.attackRoll.location,
            attack.damageType,
            attackerId
        );
    }

    if (hitDamage.perTurnSpent)
        put(flow, markPerTurnSpent(getP(flow, targetId)));

    if (guarded.guardianId) {
        const guardian = getP(flow, guarded.guardianId);

        put(flow, applyDamageToTarget(
            guardian,
            guarded.guardianDamage,
            flow.ctx.rules
        ));
        applyFlowDamage(
            flow,
            guardian,
            guarded.guardianDamage,
            p.attackRoll.isCritical,
            p.attackRoll.location,
            attack.damageType,
            attackerId
        );

        if (
            hitDamage.afterHit &&
            (hitDamage.redirectTo || guarded.guardianDamage > 0)
        ) {
            const applied = hitDamage.afterHit(
                getP(flow, guarded.guardianId),
                p.currentRound
            );

            put(flow, applied.participant);
            flow.messages.push(applied.message);
        }

        flow.messages.push(
            textRef('battleLog.attack.guard', {
                guardian: guardian.basicInfo.name,
                damage: guarded.guardianDamage,
                target: getP(flow, targetId).basicInfo.name,
            })
        );
        settleDowned(flow, guarded.guardianId, attackerId);
    }

    settleDowned(flow, targetId, attackerId);

    applyThorns(flow, {
        attackerId,
        targetId,
        attack,
        tempHpBefore: targetBefore.combatStats.tempHp,
    });

    const hpBeforeHit = getP(flow, targetId).combatStats.currentHp;

    const messagesBeforeHit = flow.messages.length;

    const riders = p.cunningStrike?.length
        ? ruleSystemOf(flow.ctx.rules).combat.attack?.hitRiders?.({
              attacker: getP(flow, attackerId),
              round: p.currentRound,
              effects: p.cunningStrike,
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
        crit: p.attackRoll.isCritical,
        damageType: attack.damageType,
        ...hitTraits(attack),
    });

    applyHitRiders(flow, {
        attackerId,
        targetId,
        attack,
        crit: p.attackRoll.isCritical,
    });

    if (riders?.apply(flow, targetId, fired))
        settleDowned(flow, targetId, attackerId);

    ruleSystemOf(flow.ctx.rules).combat.attack?.masteries?.onStrike({
        flow,
        attackerId,
        targetId,
        attack,
        hit: true,
    });

    const abilityDamage = Math.max(
        0,
        hpBeforeHit - getP(flow, targetId).combatStats.currentHp
    );

    const abilityLines =
        abilityDamage > 0
            ? abilityDamageLines(
                  flow.messages.slice(messagesBeforeHit),
                  getP(flow, targetId).basicInfo.name,
                  abilityDamage
              )
            : [];

    applyFireWave(flow, attackerId, targetId, hitDamage.totalFinalDamage);

    if (p.hitSpells && p.hitSpells.size > 0 && isActive(getP(flow, targetId))) {
        const cast = castHitSpell({
            attacker: getP(flow, attackerId),
            targetId,
            participants: flow.ps,
            spells: p.hitSpells,
            round: p.currentRound,
            battleId: p.battleId,
            attackKind: attackKindOf(attack.type),
            map: flow.ctx.map,
            rng: flow.ctx.rng,
            rules: flow.ctx.rules,
        });

        flow.ps = cast.participants;
        flow.messages.push(...cast.messages);
    }

    const vampirism = applyVampirism(
        flow.ps,
        attackerId,
        hitDamage.totalFinalDamage,
        attack.type,
        flow.ctx.rules
    );

    if (vampirism.updatedAttacker) put(flow, vampirism.updatedAttacker);

    if (abilityDamage <= 0)
        return { hitDamage, vampirismHeal: vampirism.vampirismHeal };

    const total = hitDamage.damageCalculation.totalDamage + abilityDamage;

    return {
        hitDamage: {
            ...hitDamage,
            physicalDamage: hitDamage.physicalDamage + abilityDamage,
            totalFinalDamage: hitDamage.totalFinalDamage + abilityDamage,
            damageCalculation: {
                ...hitDamage.damageCalculation,
                totalDamage: total,
                breakdown: [
                    ...hitDamage.damageCalculation.breakdown,
                    ...abilityLines,
                ],
            },
        },
        vampirismHeal: vampirism.vampirismHeal,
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

const ABILITY_HIT_LINE = /^💥 (.+?): .+ −(\d+) HP$/;

const HIT_KEYS: ReadonlySet<string> = new Set([
    'battleLog.maneuver.damage',
    'abilityText.log.damage',
]);

/** An ability hit on the target from a line: a legacy string, or a ref with `{ ability, target, dealt | amount }`. */
function abilityHitOf(
    line: LogLine,
    targetName: string
): { name: LogLine; amount: number } | null {
    if (typeof line === 'string') {
        const match = ABILITY_HIT_LINE.exec(line);

        return match && line.includes(`${match[1]}: ${targetName} −`)
            ? { name: match[1], amount: Number(match[2]) }
            : null;
    }

    const { params } = line;

    if (!HIT_KEYS.has(line.message) || !params || params.target !== targetName)
        return null;

    const { ability } = params;

    return {
        name: typeof ability === 'number' ? String(ability) : ability,
        amount: Number(params.dealt ?? params.amount),
    };
}

function abilityDamageLines(
    messages: LogLine[],
    targetName: string,
    total: number
): DamageRow[] {
    const rows = messages.flatMap((m) => {
        const hit = abilityHitOf(m, targetName);

        return hit
            ? [
                  {
                      label: textRef('battleLog.damage.rows.abilityHit', {
                          name: hit.name,
                          amount: hit.amount,
                      }),
                      tone: 'note' as const,
                  },
              ]
            : [];
    });

    return rows.length > 0
        ? rows
        : [
              {
                  label: textRef('battleLog.damage.rows.abilityTotal', {
                      total,
                  }),
                  tone: 'note',
              },
          ];
}

function applyFireWave(
    flow: ActionFlow,
    attackerId: string,
    targetId: string,
    hitDamage: number
): void {
    for (const f of findFlags(flow.ps, attackerId, 'fireWave')) {
        const amount = Math.floor((hitDamage * f.percent) / 100);

        if (amount <= 0) continue;

        const victims = fireWaveVictims(
            flow.ctx.map,
            flow.ps,
            getP(flow, attackerId),
            targetId,
            f.size,
            flow.ctx.rules
        );

        const r = dealResistedHits(
            flow.ps,
            victims.map((targetId) => ({ targetId, amount })),
            {
                actorId: attackerId,
                damageType: 'fire',
                rules: flow.ctx.rules,
                rng: flow.ctx.rng,
            }
        );

        flow.ps = r.participants;
        flow.messages.push(...r.messages);

        const parts = r.results.map(
            ({ targetId: id, dealt }) =>
                `${getP(flow, id).basicInfo.name} (−${dealt})`
        );

        for (const d of r.downed) settleDowned(flow, d.victimId, attackerId);

        if (parts.length > 0)
            flow.messages.push(
                textRef('battleLog.attack.fireWave', {
                    parts: parts.join(', '),
                })
            );
    }
}
