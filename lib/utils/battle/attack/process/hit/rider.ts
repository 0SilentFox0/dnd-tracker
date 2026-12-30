import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import { conditionKeysOf } from '@/lib/utils/abilities/engine/core/run/condition-keys';
import { narrowEventTarget } from '@/lib/utils/abilities/engine/core/when';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import {
    critDoublesDice,
    doubledDice,
} from '@/lib/utils/battle/attack/crit/dice';
import {
    type ActionFlow,
    applyFlowDamage,
    fireNested,
    getP,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { applyBalanceDamageMultiplier } from '@/lib/utils/battle/damage/balance-multiplier';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import {
    creatureTypeIn,
    creatureTypeOf,
} from '@/lib/utils/battle/participant/creature-type';
import { dealsNoDamage } from '@/lib/utils/battle/participant/state';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { absentSaveLine } from '@/lib/utils/battle/saves/none';
import { rollDice } from '@/lib/utils/common/dice';
import type { ResolvedAbility } from '@/types/abilities';
import type {
    ActiveEffect,
    BattleAttack,
    BattleParticipant,
} from '@/types/battle';

const matches = (e: ActiveEffect, attack: BattleAttack) =>
    !!e.hitRider &&
    (e.hitRider.attackKind === 'any' ||
        e.hitRider.attackKind === attackKindOf(attack.type));

const ridersOf = (p: BattleParticipant, attack: BattleAttack) =>
    p.battleData.activeEffects.filter((e) => matches(e, attack));

function spendCharge(
    flow: ActionFlow,
    attackerId: string,
    rider: ActiveEffect
): void {
    const attacker = getP(flow, attackerId);

    const left = (rider.hitRider?.chargesLeft ?? 1) - 1;

    if (left <= 0) {
        put(
            flow,
            removeEffects(attacker, (e) => e.id === rider.id).participant
        );

        return;
    }

    put(flow, {
        ...attacker,
        battleData: {
            ...attacker.battleData,
            activeEffects: attacker.battleData.activeEffects.map((e) =>
                e.id === rider.id && e.hitRider
                    ? { ...e, hitRider: { ...e.hitRider, chargesLeft: left } }
                    : e
            ),
        },
    });
}

function riderAbility(rider: ActiveEffect): ResolvedAbility {
    const key = (rider.abilityKey ?? rider.id).split('#')[0];

    return {
        id: `rider-${rider.id}`,
        name: rider.name,
        trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
        effects: [],
        stackable: false,
        key,
        source: { type: 'skill', id: key, name: rider.name },
    } as ResolvedAbility;
}

function applyRiderEffects(
    flow: ActionFlow,
    rider: ActiveEffect,
    a: {
        attackerId: string;
        targetId: string;
        effects: NonRandomEffect[];
        base: number;
    }
): void {
    const state = rider.hitRider;

    if (!state) return;

    const ownerId = findParticipant(flow.ps, state.casterId)
        ? state.casterId
        : a.attackerId;

    a.effects.forEach((effect, i) => {
        const r = applyEffect({
            participants: flow.ps,
            ability: riderAbility(rider),
            effectIndex: a.base + i,
            ownerId,
            effect,
            targetIds: [a.targetId],
            event: {
                type: 'spellCast',
                phase: 'after',
                actorId: ownerId,
                targetIds: [a.targetId],
            },
            ctx: flow.ctx,
        });

        flow.ps = r.participants;
        flow.messages.push(...r.messages);

        for (const ev of r.events ?? []) fireNested(flow, ev);
    });
}

function riderSave(
    flow: ActionFlow,
    rider: ActiveEffect,
    attackerId: string,
    targetId: string
): void {
    const state = rider.hitRider;

    if (!state?.save || !isActive(getP(flow, targetId))) return;

    const target = getP(flow, targetId);

    const saves = savesOf(flow.ctx.rules);

    if (saves.absent) {
        flow.messages.push(absentSaveLine(target, rider.name));

        return;
    }

    const owner =
        findParticipant(flow.ps, state.casterId) ?? getP(flow, attackerId);

    const modes = (state.save.saveModeIf ?? []).filter((e) =>
        evaluateCondition(e.if, {
            owner,
            participants: flow.ps,
            event: narrowEventTarget(null, targetId),
            rules: flow.ctx.rules,
            map: flow.ctx.map,
        })
    );

    const result = saves.roll({
        target,
        ability: state.save.ability,
        dc: state.save.dc,
        participants: flow.ps,
        rules: flow.ctx.rules,
        rng: flow.ctx.rng,
        vsSpell: true,
        source: {
            creatureType: owner.abilities.creatureType,
            conditions: conditionKeysOf(state.save.onFail),
        },
        ...(modes.some((m) => m.mode === 'advantage') && { advantage: true }),
        ...(modes.some((m) => m.mode === 'disadvantage') && {
            disadvantage: true,
        }),
        ...(modes.some((m) => m.mode === 'autoFail') && { autoFail: true }),
    });

    flow.messages.push(
        textRef('battleLog.spellFx.riderSave', {
            target: target.basicInfo.name,
            rider: rider.name,
            ability: state.save.ability.toUpperCase(),
            total: result.total,
            dc: state.save.dc ?? '-',
            dcOf: state.casterId,
            success: String(result.success),
        })
    );

    if (result.success) return;

    applyRiderEffects(flow, rider, {
        attackerId,
        targetId,
        effects: state.save.onFail,
        base: 100,
    });
}

function riderDamage(
    flow: ActionFlow,
    rider: ActiveEffect,
    attackerId: string,
    targetId: string,
    crit: boolean
): void {
    const state = rider.hitRider;

    if (!state) return;

    const attacker = getP(flow, attackerId);

    if (dealsNoDamage(attacker)) return;

    const target = getP(flow, targetId);

    const bonus =
        state.extraVs &&
        creatureTypeIn(state.extraVs.creatureTypes, creatureTypeOf(target))
            ? state.extraVs.dice
            : undefined;

    const base = critDoublesDice(flow.ctx.rules, crit)
        ? doubledDice(state.extraDice)
        : state.extraDice;

    const dice = bonus
        ? `${base}+${critDoublesDice(flow.ctx.rules, crit) ? doubledDice(bonus) : bonus}`
        : base;

    const rolled = rollDice(dice, flow.ctx.rng);

    const planned = applyBalanceDamageMultiplier(attacker, rolled).damage;

    const resisted = applyResistance(target, planned, state.damageType, {
        participants: flow.ps,
        fromSpell: true,
        rules: flow.ctx.rules,
        rng: flow.ctx.rng,
        attacker,
    });

    if (resisted.perTurnSpent) put(flow, markPerTurnSpent(target));

    flow.messages.push(
        `🎲 ${rider.name}: ${dice} = ${rolled} (${state.damageType})`
    );

    const { amount: dealt } = mitigateBySystem({
        target,
        amount: resisted.finalDamage,
        damageType: state.damageType,
        source: 'rider',
        attacker,
        rules: flow.ctx.rules,
        rng: flow.ctx.rng,
    });

    if (dealt <= 0) return;

    put(flow, applyRawDamage(getP(flow, targetId), dealt));
    applyFlowDamage(
        flow,
        target,
        dealt,
        crit,
        undefined,
        state.damageType,
        attackerId
    );
    flow.messages.push(
        `💥 ${rider.name}: ${target.basicInfo.name} −${dealt} HP`
    );
}

export function applyHitRiders(
    flow: ActionFlow,
    a: {
        attackerId: string;
        targetId: string;
        attack: BattleAttack;
        crit: boolean;
    }
): void {
    for (const rider of ridersOf(getP(flow, a.attackerId), a.attack)) {
        if (!isActive(getP(flow, a.targetId))) break;

        riderDamage(flow, rider, a.attackerId, a.targetId, a.crit);
        spendCharge(flow, a.attackerId, rider);

        if (!isActive(getP(flow, a.targetId))) {
            settleDowned(flow, a.targetId, a.attackerId);

            continue;
        }

        if (rider.hitRider?.onHit)
            applyRiderEffects(flow, rider, {
                attackerId: a.attackerId,
                targetId: a.targetId,
                effects: rider.hitRider.onHit,
                base: 200,
            });

        riderSave(flow, rider, a.attackerId, a.targetId);
    }
}

export function spendRidersOnMiss(
    flow: ActionFlow,
    a: { attackerId: string; attack: BattleAttack }
): void {
    for (const rider of ridersOf(getP(flow, a.attackerId), a.attack)) {
        if (!rider.hitRider?.consumeOnMiss) continue;

        flow.messages.push(
            textRef('battleLog.spellFx.riderMissSpent', { rider: rider.name })
        );
        spendCharge(flow, a.attackerId, rider);
    }
}
