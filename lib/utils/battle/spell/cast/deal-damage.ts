import { textRef } from '@/lib/i18n/text-ref';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/amount';
import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import { fallDamageNegated } from '@/lib/utils/abilities/engine/effects/fall-damage';
import {
    applyRawDamage,
    applyRawHeal,
} from '@/lib/utils/abilities/engine/effects/hp';
import type { Effect } from '@/lib/utils/abilities/schema';
import {
    applyFlowDamage,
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
import {
    applySoakAfterHit,
    soakSpellHit,
} from '@/lib/utils/battle/spell/cast/soak';
import {
    isDamageEffect,
    type SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { weakerOf } from '@/lib/utils/battle/spell/cast/suppression-roll';
import { computeSpellPower } from '@/lib/utils/battle/spell/power';
import { objectsNear } from '@/lib/utils/battle/summon/objects-near';
import { rollDice } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export const casterIdOf = (state: SpellCastState) => state.caster.basicInfo.id;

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

function plannedDamage(
    state: SpellCastState,
    effect: Extract<Effect, { kind: 'dealDamage' }>,
    target: BattleParticipant,
    roll: number,
    index: number
) {
    const { flow, spell } = state;

    const rolls = spell.definition.perObjectFeet
        ? objectsNear(
              flow.ps,
              casterIdOf(state),
              spell.id,
              target,
              spell.definition.perObjectFeet,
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

    return { lethal, planned };
}

function commitSpellDamage(
    state: SpellCastState,
    effect: Extract<Effect, { kind: 'dealDamage' }>,
    target: BattleParticipant,
    resisted: Pick<
        ReturnType<typeof applyResistance>,
        'finalDamage' | 'steps' | 'immunityApplied' | 'perTurnSpent'
    >,
    soak: ReturnType<typeof soakSpellHit>,
    crit: boolean
): void {
    const { flow } = state;

    const id = target.basicInfo.id;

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
        crit,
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

export function dealSpellDamage(
    state: SpellCastState,
    effect: Extract<Effect, { kind: 'dealDamage' }>,
    id: string,
    roll: number,
    index: number,
    crit = false
): void {
    const { flow, spell } = state;

    const target = getP(flow, id);

    const { lethal, planned } = plannedDamage(
        state,
        effect,
        target,
        roll,
        index
    );

    if (planned <= 0 || fallDamageNegated(flow.ps, id, effect)) return;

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

    const victim = soak?.redirectTo ? getP(flow, soak.redirectTo) : target;

    const resisted = lethal
        ? {
              finalDamage: planned,
              steps: [],
              immunityApplied: false,
              perTurnSpent: false,
          }
        : applyResistance(
              victim,
              soak?.amount ?? planned,
              effect.damageType ?? 'magic',
              {
                  participants: flow.ps,
                  fromSpell: true,
                  school: spell.groupId,
                  extra: state.actionModifiers[id],
                  rules: flow.ctx.rules,
                  rng: state.rng,
                  attacker: getP(flow, casterIdOf(state)),
              }
          );

    commitSpellDamage(state, effect, victim, resisted, soak, crit);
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
        suppression: weakerOf(state.suppressionRoll),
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
        suppression: null,
    }).heal;
}

export const baseFor = (state: SpellCastState, e: Effect, id: string) => {
    if (e.kind === 'dealDamage' && e.byDistance)
        return distanceDamage(state, e.byDistance, id);

    if (isDamageEffect(e))
        return e.kind === 'dot'
            ? (state.power.uncutDamage ?? state.power.damage)
            : state.power.damage;

    return healFlagsOf(state.flow.ps, id).maximize
        ? maxedHeal(state)
        : state.power.heal;
};

