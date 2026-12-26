import { textRef } from '@/lib/i18n/translate/text-ref';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import { fallDamageNegated } from '@/lib/utils/abilities/engine/effects/fall-damage';
import type { Effect } from '@/lib/utils/abilities/schema';
import {
    critDoublesDice,
    doubledDice,
} from '@/lib/utils/battle/attack/crit/dice';
import { getP, put } from '@/lib/utils/battle/common/action-flow';
import { applyBalanceDamageMultiplier } from '@/lib/utils/battle/damage/balance-multiplier';
import { isLethal, lethalAmount } from '@/lib/utils/battle/damage/lethal';
import { bothOnMap, cellsOf, footprintDistance } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { dealsNoDamage } from '@/lib/utils/battle/participant/state';
import { applyResistance, immunityNote } from '@/lib/utils/battle/resistance';
import { isDamageEffect } from '@/lib/utils/battle/spell/cast/effect-queries';
import { soakSpellHit } from '@/lib/utils/battle/spell/cast/hit/soak';
import {
    addSpellHitPart,
    reductionSpentThisHit,
} from '@/lib/utils/battle/spell/cast/hit/spell-hit';
import { weakerOf } from '@/lib/utils/battle/spell/cast/hit/suppression-roll';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { computeSpellPower } from '@/lib/utils/battle/spell/numbers/power';
import { objectsNear } from '@/lib/utils/battle/summon/objects-near';
import { rollDice } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export const casterIdOf = (state: SpellCastState) => state.caster.basicInfo.id;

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

interface SpellDamageAt {
    id: string;
    index: number;
    roll: number;
    crit: boolean;
    /** Share of the effect's own dice the target takes; the spell roll comes in already scaled */
    ownShare: number;
    ownMultiplier: number;
    maxDice?: boolean;
    /** A crit die no shared roll carries */
    ownExtra?: number;
}

function plannedDamage(
    state: SpellCastState,
    effect: Extract<Effect, { kind: 'dealDamage' }>,
    target: BattleParticipant,
    at: SpellDamageAt
) {
    const { roll, index, ownShare, ownMultiplier, crit, maxDice } = at;

    const { flow, spell } = state;

    const amount =
        typeof effect.amount === 'string' &&
        !maxDice &&
        critDoublesDice(flow.ctx.rules, crit)
            ? doubledDice(effect.amount)
            : effect.amount;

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

    const rolled = Array.from({ length: rolls }).reduce<number>(
        (sum) =>
            sum +
            resolveAmount(amount, {
                owner: getP(flow, casterIdOf(state)),
                target,
                spellRoll: roll,
                rng: maxDice ? () => 1 - Number.EPSILON : state.rng,
                participants: flow.ps,
                rules: flow.ctx.rules,
            }),
        0
    );

    const raw = Math.floor(
        (rolled + (at.ownExtra ?? 0)) * ownShare * ownMultiplier
    );

    const share = effect.falloff
        ? effect.falloff[Math.min(index, effect.falloff.length - 1)]
        : 100;

    const lethal = ownShare === 1 && isLethal(target, effect.killIfHpAtMost);

    const planned = lethal
        ? lethalAmount(target)
        : applyBalanceDamageMultiplier(
              state.caster,
              Math.floor((raw * share) / 100)
          ).damage;

    return { lethal, planned };
}

/** Adds one part to the open hit; `settleSpellHits` runs its consequences */
export function dealSpellDamage(
    state: SpellCastState,
    effect: Extract<Effect, { kind: 'dealDamage' }>,
    at: SpellDamageAt
): void {
    const { flow, spell } = state;

    const { id } = at;

    const target = getP(flow, id);

    const { lethal, planned } = plannedDamage(state, effect, target, at);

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

    const victimId = victim.basicInfo.id;

    const damageType = effect.damageType ?? 'magic';

    const resisted = lethal
        ? {
              finalDamage: planned,
              steps: [],
              immunityApplied: false,
              perTurnSpent: false,
          }
        : applyResistance(victim, soak?.amount ?? planned, damageType, {
              participants: flow.ps,
              fromSpell: true,
              school: spell.groupId,
              extra: state.actionModifiers[id],
              rules: flow.ctx.rules,
              rng: state.rng,
              attacker: getP(flow, casterIdOf(state)),
              perTurnSpent: reductionSpentThisHit(state, victimId),
          });

    const { finalDamage, steps, immunityApplied, perTurnSpent } = resisted;

    addSpellHitPart(
        state,
        victim,
        {
            damage: finalDamage,
            damageType,
            perTurnSpent,
            soak,
            ...(finalDamage === 0 &&
                immunityApplied && {
                    note: immunityNote(victim.basicInfo.name, steps),
                }),
        },
        at.crit
    );

    state.touchedIds.add(victimId);
    state.dealt += finalDamage;
    state.dealtTo = {
        ...state.dealtTo,
        [victimId]: (state.dealtTo?.[victimId] ?? 0) + finalDamage,
    };
    state.damageSteps[victimId] = [
        ...(state.damageSteps[victimId] ?? []),
        ...(soak?.steps ?? []),
        ...steps,
    ];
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
