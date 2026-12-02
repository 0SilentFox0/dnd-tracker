import { textRef } from '@/lib/i18n/text-ref';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/amount';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import { whenBranch } from '@/lib/utils/abilities/engine/core/when';
import {
    applyRawDamage,
    applyRawHeal,
} from '@/lib/utils/abilities/engine/effects/hp';
import { conditionReadsSave } from '@/lib/utils/abilities/registry/conditions';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import {
    applyFlowDamage,
    fire,
    fireNested,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import { healedEvent } from '@/lib/utils/battle/common/emit-events';
import { applyBalanceDamageMultiplier } from '@/lib/utils/battle/damage/balance-multiplier';
import { isLethal, lethalAmount } from '@/lib/utils/battle/damage/lethal';
import { bothOnMap, cellsOf, footprintDistance } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { dealsNoDamage } from '@/lib/utils/battle/participant/state';
import {
    applyResistance,
    immunityNote,
    markPerTurnSpent,
} from '@/lib/utils/battle/resistance';
import { outcomeFor } from '@/lib/utils/battle/spell/cast/outcome';
import {
    applySoakAfterHit,
    soakSpellHit,
} from '@/lib/utils/battle/spell/cast/soak';
import {
    isDamageEffect,
    NO_TARGET_KINDS,
    type Outcome,
    type SpellCastState,
    usesRoll,
} from '@/lib/utils/battle/spell/cast/state';
import { computeSpellPower } from '@/lib/utils/battle/spell/power';
import { objectsNear } from '@/lib/utils/battle/summon/objects-near';
import { rollDice } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';

const casterIdOf = (state: SpellCastState) => state.caster.basicInfo.id;

function freezeSpellRoll(effect: Effect, roll: number): Effect {
    if (
        effect.kind !== 'damageBonus' ||
        typeof effect.flat !== 'object' ||
        !('spellRoll' in effect.flat)
    )
        return effect;

    return {
        ...effect,
        flat: Math.trunc((roll * effect.flat.spellRoll) / 100),
    };
}

function scaleUpcast(effect: Effect, steps: number): Effect {
    if (steps <= 0) return effect;

    if (
        (effect.kind === 'tempHp' || effect.kind === 'maxHpBoost') &&
        effect.upcastAmount &&
        typeof effect.amount === 'number'
    )
        return {
            ...effect,
            amount: effect.amount + effect.upcastAmount * steps,
        };

    if (
        effect.kind === 'flag' &&
        effect.flag === 'thorns' &&
        effect.upcastDamage
    )
        return {
            ...effect,
            damage: effect.damage + effect.upcastDamage * steps,
        };

    return effect;
}

function runEffect(
    state: SpellCastState,
    source: Effect,
    effectIndex: number,
    ids: string[],
    roll: number
): void {
    const { flow } = state;

    const effect = scaleUpcast(
        freezeSpellRoll(source, roll),
        ruleSystemOf(flow.ctx.rules).magic.upcast.steps(
            state.spell.level,
            state.castLevel
        )
    );

    const event: AbilityEvent = {
        type: 'spellCast',
        phase: 'after',
        actorId: casterIdOf(state),
        targetIds: state.targetIds,
        ...state.info,
        roll,
        damage:
            effect.kind === 'maxHpBoost' && effect.fromDamageDealt
                ? (state.dealtTo?.[ids[0]] ?? 0)
                : state.dealt,
    };

    const r = applyEffect({
        participants: flow.ps,
        ability: state.ability,
        effectIndex,
        ownerId: casterIdOf(state),
        effect,
        targetIds: ids,
        event,
        ctx: flow.ctx,
    });

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    state.summons.push(...(r.summons ?? []));

    for (const ev of r.events ?? []) fireNested(flow, ev);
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

function scheduleHit(
    state: SpellCastState,
    delay: { feet: number; perRoundFeet: number },
    damageType: string,
    id: string,
    amount: number
): boolean {
    const { flow, spell } = state;

    const me = getP(flow, casterIdOf(state));

    const target = getP(flow, id);

    if (!bothOnMap(flow.ctx.map, me, target)) return false;

    const grid = gridOf(flow.ctx.map);

    const feet =
        footprintDistance(cellsOf(me, grid), cellsOf(target, grid), grid) *
        cellFeetOf(flow.ctx.rules);

    const { feet: near, perRoundFeet } = delay;

    if (feet <= near) return false;

    const atRound = flow.ctx.round + Math.ceil(feet / perRoundFeet) - 1;

    const pending = me.battleData.pendingHits ?? [];

    put(flow, {
        ...me,
        battleData: {
            ...me.battleData,
            pendingHits: [
                ...pending,
                {
                    id: `${spell.id}:${flow.ctx.round}:${id}:${pending.length}`,
                    targetId: id,
                    atRound,
                    amount,
                    damageType,
                    spellName: spell.name,
                    school: spell.groupId,
                },
            ],
        },
    });
    flow.messages.push(
        textRef('battleLog.spellFx.delayed', {
            target: target.basicInfo.name,
            spell: spell.name,
            round: atRound,
            feet,
        })
    );

    return true;
}

function dealSpellDamage(
    state: SpellCastState,
    effect: Extract<Effect, { kind: 'dealDamage' }>,
    id: string,
    roll: number,
    index: number
): void {
    const { flow, spell } = state;

    const target = getP(flow, id);

    const rolls = state.spell.definition.perObjectFeet
        ? objectsNear(
              flow.ps,
              casterIdOf(state),
              spell.id,
              target,
              state.spell.definition.perObjectFeet,
              flow.ctx.rules,
              gridOf(flow.ctx.map)
          ).length
        : 1;

    const raw = Array.from({ length: rolls }).reduce<number>(
        (sum) =>
            sum +
            resolveAmount(effect.amount, {
                owner: getP(flow, casterIdOf(state)),
                target,
                spellRoll: roll,
                rng: state.rng,
                participants: flow.ps,
                rules: flow.ctx.rules,
            }),
        0
    );

    const share = effect.falloff
        ? effect.falloff[Math.min(index, effect.falloff.length - 1)]
        : 100;

    const lethal = isLethal(target, effect.killIfHpAtMost);

    const planned = lethal
        ? lethalAmount(target)
        : applyBalanceDamageMultiplier(
              state.caster,
              Math.floor((raw * share) / 100)
          ).damage;

    if (planned <= 0) return;

    if (dealsNoDamage(getP(flow, casterIdOf(state)))) {
        flow.messages.push(
            textRef('battleLog.spellFx.pacified', {
                caster: state.caster.basicInfo.name,
                spell: spell.name,
            })
        );

        return;
    }

    if (
        effect.delayIfBeyond &&
        scheduleHit(
            state,
            effect.delayIfBeyond,
            effect.damageType ?? 'magic',
            id,
            planned
        )
    )
        return;

    const soak = lethal ? undefined : soakSpellHit(state, id, planned);

    const resisted = lethal
        ? {
              finalDamage: planned,
              steps: [],
              immunityApplied: false,
              perTurnSpent: false,
          }
        : applyResistance(
              target,
              soak?.amount ?? planned,
              effect.damageType ?? 'magic',
              {
                  participants: flow.ps,
                  fromSpell: true,
                  school: spell.groupId,
                  extra: state.actionModifiers[id],
                  rules: flow.ctx.rules,
                  rng: state.rng,
              }
          );

    put(flow, applyRawDamage(target, resisted.finalDamage));
    state.dealt += resisted.finalDamage;
    state.dealtTo = {
        ...state.dealtTo,
        [id]: (state.dealtTo?.[id] ?? 0) + resisted.finalDamage,
    };
    applyFlowDamage(
        flow,
        target,
        resisted.finalDamage,
        undefined,
        undefined,
        effect.damageType ?? 'magic',
        casterIdOf(state)
    );

    if (resisted.perTurnSpent)
        put(flow, markPerTurnSpent(getP(flow, id)));

    applySoakAfterHit(state, id, soak);
    absorbSpellDamage(state, id, resisted.finalDamage);
    state.damageSteps[id] = [
        ...(state.damageSteps[id] ?? []),
        ...(soak?.steps ?? []),
        ...resisted.steps,
    ];

    if (resisted.finalDamage === 0 && resisted.immunityApplied)
        flow.messages.push(immunityNote(target.basicInfo.name, resisted.steps));
}

const DICE_COUNT = /^(\d+)d(\d+)$/;

function rangeDice(state: SpellCastState, dice: string): string {
    const { definition, level } = state.spell;

    const extra = definition.fixedDice
        ? 0
        : (definition.upcastDice ?? 0) *
          ruleSystemOf(state.flow.ctx.rules).magic.upcast.steps(
              level,
              state.castLevel
          );

    const m = DICE_COUNT.exec(dice);

    return m && extra > 0 ? `${Number(m[1]) + extra}d${m[2]}` : dice;
}

function distanceDamage(
    state: SpellCastState,
    ranges: NonNullable<Extract<Effect, { kind: 'dealDamage' }>['byDistance']>,
    id: string
): number {
    const { flow } = state;

    const me = getP(flow, casterIdOf(state));

    const target = getP(flow, id);

    const onMap = bothOnMap(flow.ctx.map, me, target);

    const grid = gridOf(flow.ctx.map);

    const feet = onMap
        ? footprintDistance(cellsOf(me, grid), cellsOf(target, grid), grid) *
          cellFeetOf(flow.ctx.rules)
        : 0;

    if (!onMap)
        flow.messages.push(
            textRef('battleLog.spellFx.noMapRange', { spell: state.spell.name })
        );

    const range =
        ranges.find((r) => r.maxFeet >= feet) ?? ranges[ranges.length - 1];

    const dice = rangeDice(state, range.dice);

    if (onMap)
        flow.messages.push(
            textRef('battleLog.spellFx.distanceDice', {
                target: target.basicInfo.name,
                feet,
                dice,
            })
        );

    const rolled = rollDice(dice, state.rng);

    return computeSpellPower({
        caster: me,
        rules: state.flow.ctx.rules,
        groupId: state.spell.groupId,
        rolls: [rolled],
        participants: flow.ps,
        extra: state.actionModifiers[casterIdOf(state)],
        addAbilityMod: state.spell.definition.addAbilityMod,
        damageBonus:
            (state.spell.definition.damageBonus ?? 0) + state.extensionDamage ||
            undefined,
        rng: state.rng,
    }).damage;
}

function maxedHeal(state: SpellCastState): number {
    const { flow, spell } = state;

    return computeSpellPower({
        caster: getP(flow, casterIdOf(state)),
        rules: flow.ctx.rules,
        groupId: spell.groupId,
        rolls: state.diceRolls.map(() => state.diceSides),
        participants: flow.ps,
        extra: state.actionModifiers[casterIdOf(state)],
        addAbilityMod: spell.definition.addAbilityMod,
        damageBonus:
            (spell.definition.damageBonus ?? 0) + state.extensionDamage ||
            undefined,
    }).heal;
}

const baseFor = (state: SpellCastState, e: Effect, id: string) => {
    if (e.kind === 'dealDamage' && e.byDistance)
        return distanceDamage(state, e.byDistance, id);

    if (isDamageEffect(e)) return state.power.damage;

    return healFlagsOf(state.flow.ps, id).maximize
        ? maxedHeal(state)
        : state.power.heal;
};

export function fireSpellHit(
    state: SpellCastState,
    id: string,
    damage: number
): void {
    const attack = state.outcomes.get(id)?.attack;

    if (!attack) return;

    const firstDamage = state.spell.definition.effects.find(
        (e): e is Extract<Effect, { kind: 'dealDamage' }> =>
            e.kind === 'dealDamage'
    );

    fire(state.flow, {
        type: 'hit',
        actorId: casterIdOf(state),
        targetId: id,
        attackKind: attack.kind,
        spellId: state.spell.id,
        damage,
        crit: attack.crit,
        damageType: firstDamage?.damageType ?? 'magic',
    });
}

export function applyTo(
    state: SpellCastState,
    effect: Effect,
    effectIndex: number,
    id: string,
    index: number
): void {
    applyWithOutcome(state, effect, effectIndex, id, index, undefined);
}

function applyWithOutcome(
    state: SpellCastState,
    effect: Effect,
    effectIndex: number,
    id: string,
    index: number,
    forced: Outcome | undefined
): void {
    state.touchedIds.add(id);

    if (effect.kind === 'when') {
        const known = outcomeFor(state, id);

        const branch = whenBranch(effect, {
            owner: getP(state.flow, casterIdOf(state)),
            targetId: id,
            participants: state.flow.ps,
            event: null,
            ctx: {
                rules: state.flow.ctx.rules,
                map: state.flow.ctx.map,
                save: known.save,
            },
        });

        const ungated =
            conditionReadsSave(effect.if) && known.save
                ? {
                      skip: false,
                      factor: 1,
                      raceMultiplier: known.raceMultiplier,
                  }
                : undefined;

        for (const b of branch)
            applyWithOutcome(state, b, effectIndex, id, index, ungated);

        return;
    }

    if (NO_TARGET_KINDS.has(effect.kind))
        return runEffect(
            state,
            effect,
            effectIndex,
            [id],
            baseFor(state, effect, id)
        );

    const outcome = forced ?? outcomeFor(state, id);

    if (
        outcome.negateEffects &&
        effect.kind !== 'dealDamage' &&
        effect.kind !== 'heal'
    )
        return;

    if (outcome.skip || (outcome.factor < 1 && !usesRoll(effect))) return;

    if (outcome.halfMiss && effect.kind !== 'dealDamage') return;

    const base =
        baseFor(state, effect, id) +
        (isDamageEffect(effect) ? (outcome.critExtra ?? 0) : 0);

    const roll = Math.floor(
        (outcome.halfMiss ? Math.floor(base / 2) : base) *
            outcome.factor *
            (isDamageEffect(effect) ? outcome.raceMultiplier : 1)
    );

    if (effect.kind === 'dealDamage')
        dealSpellDamage(state, effect, id, roll, index);
    else runEffect(state, effect, effectIndex, [id], roll);
}
