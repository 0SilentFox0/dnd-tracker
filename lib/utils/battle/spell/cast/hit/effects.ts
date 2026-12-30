import { SUMMON_COUNT_BOUNDS } from '@/lib/constants/spells/spells';
import { castValueOr } from '@/lib/utils/abilities/engine/core/formula/cast-values';
import { whenBranch } from '@/lib/utils/abilities/engine/core/when';
import { conditionReadsSave } from '@/lib/utils/abilities/registry/condition-needs';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { pickWeighted } from '@/lib/utils/abilities/registry/effects/forced';
import type { Effect } from '@/lib/utils/abilities/schema';
import { isCastValue } from '@/lib/utils/abilities/schema/cast-value-guard';
import { fire, fireNested, getP } from '@/lib/utils/battle/common/action-flow';
import {
    canDealDamage,
    hasOwnDamage,
    isDamageEffect,
    NO_TARGET_KINDS,
    usesRoll,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import {
    baseFor,
    casterIdOf,
    dealSpellDamage,
} from '@/lib/utils/battle/spell/cast/hit/deal-damage';
import { freezeCasterFormulas } from '@/lib/utils/battle/spell/cast/hit/freeze-caster-formulas';
import { settleSpellHits } from '@/lib/utils/battle/spell/cast/hit/spell-hit';
import { weakerOf } from '@/lib/utils/battle/spell/cast/hit/suppression-roll';
import { outcomeFor } from '@/lib/utils/battle/spell/cast/outcome/outcome';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { weakenEffect } from '@/lib/utils/battle/spell/numbers/weaken';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

function freezeRolledSpellBonus(effect: Effect, roll: number): Effect {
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

export function freezeSummonCount(
    effect: Effect,
    caster: BattleParticipant | undefined,
    sl: number
): Effect {
    if (effect.kind !== 'summon' || !isCastValue(effect.count) || !caster)
        return effect;

    return {
        ...effect,
        count: castValueOr(effect.count, caster, SUMMON_COUNT_BOUNDS, sl),
    };
}

function scaleUpcast(effect: Effect, steps: number): Effect {
    if (steps <= 0) return effect;

    if (
        (effect.kind === 'tempHp' ||
            effect.kind === 'maxHpBoost' ||
            effect.kind === 'heal') &&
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

    if (
        effect.kind === 'flag' &&
        effect.flag === 'spellImmunity' &&
        effect.upcastLevel &&
        effect.maxLevel !== undefined
    )
        return { ...effect, maxLevel: effect.maxLevel + steps };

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

    const caster = getP(flow, casterIdOf(state));

    const suppression = weakerOf(state.suppressionRoll);

    const upcast = scaleUpcast(
        freezeSummonCount(
            freezeCasterFormulas(
                freezeRolledSpellBonus(source, roll),
                caster,
                flow.ps
            ),
            state.caster,
            state.castMargin ?? 0
        ),
        ruleSystemOf(flow.ctx.rules).magic.upcast.steps(
            state.spell.level,
            state.castLevel
        )
    );

    const effect = suppression
        ? weakenEffect(upcast, suppression.percent)
        : upcast;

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
        weaken: suppression?.percent,
    });

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    state.summons.push(...(r.summons ?? []));

    for (const ev of r.events ?? []) fireNested(flow, ev);
}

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

export function applyPoolHeal(
    state: SpellCastState,
    effect: Effect,
    effectIndex: number,
    ids: string[]
): void {
    const open = ids.filter((id) => {
        const o = outcomeFor(state, id);

        return !o.skip && !o.negateEffects;
    });

    if (open.length)
        runEffect(
            state,
            effect,
            effectIndex,
            open,
            baseFor(state, effect, open[0])
        );
}

/** Without a shared roll the crit die goes to the first part with dice of its own, once */
function ownCritExtra(
    state: SpellCastState,
    effectIndex: number,
    outcome: Outcome
): number | undefined {
    const { effects } = state.spell.definition;

    const carried = effects.some((e) => e.kind === 'dealDamage' && usesRoll(e));

    return !carried && effects.findIndex(hasOwnDamage) === effectIndex
        ? outcome.critDie
        : undefined;
}

interface EffectAt {
    effectIndex: number;
    id: string;
    index: number;
    forced?: Outcome;
    /** Damage of the same hit may still follow: its consequences wait */
    more?: boolean;
}

export function applyTo(
    state: SpellCastState,
    effect: Effect,
    effectIndex: number,
    id: string,
    index: number
): void {
    applyWithOutcome(state, effect, { effectIndex, id, index });
}

/** One hit of the spell on one target: all its damage parts are one blow */
export function applyHit(
    state: SpellCastState,
    id: string,
    index: number,
    accepts: (effect: Effect) => boolean
): void {
    state.spell.definition.effects
        .flatMap((effect, effectIndex) =>
            accepts(effect) ? [{ effect, effectIndex }] : []
        )
        .forEach(({ effect, effectIndex }, i, all) =>
            applyWithOutcome(state, effect, {
                effectIndex,
                id,
                index,
                more: all.slice(i + 1).some((e) => canDealDamage(e.effect)),
            })
        );
}

export function applyWithOutcome(
    state: SpellCastState,
    effect: Effect,
    at: EffectAt
): void {
    applyOne(state, effect, at);

    if (!at.more) settleSpellHits(state);
}

function applyOne(state: SpellCastState, effect: Effect, at: EffectAt): void {
    const { effectIndex, id, index, forced, more } = at;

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

        branch.forEach((b, i) =>
            applyWithOutcome(state, b, {
                ...at,
                forced: ungated,
                more: more || branch.slice(i + 1).some(canDealDamage),
            })
        );

        return;
    }

    if (effect.kind === 'randomOf' && effect.perTarget) {
        const { option } = pickWeighted(
            effect.options,
            effect.weights,
            state.flow.ctx.rng
        );

        return applyWithOutcome(state, option, at);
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

    const own = hasOwnDamage(effect);

    // evasion halves the damage of a failed save too, and only the damage
    const damageOnly = outcome.factor < 1 && outcome.save?.success !== false;

    if (outcome.skip || (damageOnly && !usesRoll(effect) && !own)) return;

    if (outcome.halfMiss && effect.kind !== 'dealDamage') return;

    const base =
        baseFor(state, effect, id) +
        (isDamageEffect(effect) ? (outcome.critExtra ?? 0) : 0);

    // a factor above one multiplies damage only, never healing or an applied effect
    const roll = Math.floor(
        (outcome.halfMiss ? Math.floor(base / 2) : base) *
            (isDamageEffect(effect)
                ? outcome.factor
                : Math.min(1, outcome.factor)) *
            (isDamageEffect(effect) ? outcome.raceMultiplier : 1)
    );

    if (effect.kind === 'dealDamage')
        dealSpellDamage(state, effect, {
            id,
            index,
            roll,
            crit: !!outcome.attack?.crit,
            ownShare: own ? outcome.factor * (outcome.halfMiss ? 0.5 : 1) : 1,
            ownMultiplier: own ? outcome.raceMultiplier : 1,
            ...(own && {
                maxDice: outcome.maxDice,
                ownExtra: ownCritExtra(state, effectIndex, outcome),
            }),
        });
    else runEffect(state, effect, effectIndex, [id], roll);
}
