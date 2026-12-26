import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
import {
    findParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    forcedRollMode,
    rollModeReasons,
} from '@/lib/utils/battle/attack/bonus';
import { autoCritsAdjacent } from '@/lib/utils/battle/attack/crit/adjacent-crit';
import { cancelCritIfImmune } from '@/lib/utils/battle/attack/crit/immunity';
import { critRulesOf } from '@/lib/utils/battle/attack/crit/rules';
import { critThresholdOf } from '@/lib/utils/battle/attack/crit/threshold';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { reactToHit } from '@/lib/utils/battle/reaction/hit-against';
import { castCover } from '@/lib/utils/battle/spell/cast/outcome/cover';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { spellAttackType } from '@/lib/utils/battle/spell/numbers/attack-type';
import { spellAttackBonus } from '@/lib/utils/battle/spell/numbers/power';
import { castingAbilityOf } from '@/lib/utils/battle/spell/numbers/save-dc';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export interface AttackCtx {
    state: SpellCastState;
    target: BattleParticipant;
    pseudoAttack: BattleAttack;
}

export function buildPseudoAttack(state: SpellCastState): BattleAttack {
    const { spell } = state;

    const targeting = spell.definition.targeting;

    const range = 'range' in targeting ? targeting.range : undefined;

    return {
        name: spell.name,
        type: spellAttackType(targeting),
        attackBonus: 0,
        damageDice: '',
        damageType: 'magic',
        ...(range !== undefined && { range: String(range) }),
    };
}

/** The caster as they are at this ray: an earlier one may have used up what lasts one attack */
export const casterNow = ({ flow, caster }: SpellCastState) =>
    findParticipant(flow.ps, caster.basicInfo.id) ?? caster;

export function rollSpellAttack({ state, target, pseudoAttack }: AttackCtx) {
    const { flow, spell } = state;

    const caster = casterNow(state);

    const id = target.basicInfo.id;

    const { mode } = forcedRollMode(
        rollModeReasons(caster, pseudoAttack, flow.ps, {
            targetId: id,
            map: flow.ctx.map,
            rules: flow.ctx.rules,
        })
    );

    const mods = withSelf(flow.ps, caster);

    const modifiers = collectModifiers(mods, caster.basicInfo.id, {
        stat: 'attackBonus',
        attackKind: attackKindOf(pseudoAttack.type),
    });

    const dice = rollDiceBonuses(modifiers.rolls, state.rng);

    const bonus =
        (state.attackBonus ??
            spellAttackBonus(
                caster,
                flow.ctx.rules,
                spell.definition.addAbilityMod === true,
                castingAbilityOf(caster, spell.id, state.grant?.dcAbility)
            )) +
        modifiers.flat +
        dice.total;

    if (dice.rolls.length > 0)
        flow.messages.push(diceBonusLine(caster.basicInfo.name, dice.rolls));

    const cover = castCover(state, target);

    const targetExtra: StaticEffect[] = [
        ...(state.actionModifiers[id] ?? []),
        ...(cover
            ? [{ kind: 'modifyStat', stat: 'armor', flat: cover } as const]
            : []),
    ];

    const ac = getEffectiveArmorClass(target, flow.ps, targetExtra);

    return { mode, mods, bonus, ac, targetExtra };
}

export function attackRollOf(state: SpellCastState) {
    return ruleSystemOf(state.flow.ctx.rules).magic.attackRoll;
}

export function adjustRolled(
    { state, target, pseudoAttack }: AttackCtx,
    pre: ReturnType<typeof rollSpellAttack>,
    attackRoll: NonNullable<ReturnType<typeof attackRollOf>>
) {
    const { flow, caster } = state;

    const id = target.basicInfo.id;

    const { mode, mods, bonus, ac } = pre;

    const {
        roll,
        rolls,
        crit: natural,
        fumble,
        hit: rolledHitBase,
    } = attackRoll({
        mode,
        rng: state.rng,
        presetRoll: state.attackRolls.find((a) => a.participantId === id)?.roll,
        bonus,
        ac,
        critOn: critThresholdOf(flow.ctx.rules, mods, caster.basicInfo.id),
        fumbleOn: critRulesOf(flow.ctx.rules).fumbleOn,
    });

    const adjustedAttack = ruleSystemOf(
        flow.ctx.rules
    ).combat.attack?.adjustSpellAttack?.({
        participants: flow.ps,
        casterId: caster.basicInfo.id,
        targetId: id,
        natural: roll,
        total: roll + bonus,
        ac,
        attackKind: attackKindOf(pseudoAttack.type),
        hit: rolledHitBase,
        locked: natural || fumble,
        rng: state.rng,
        round: flow.ctx.round,
        map: flow.ctx.map,
        rules: flow.ctx.rules,
    });

    if (adjustedAttack) {
        flow.ps = applyRollUses(flow.ps, adjustedAttack.uses, flow.ctx.round);
        flow.messages.push(...adjustedAttack.lines);
    }

    return {
        roll,
        rolls,
        natural,
        fumble,
        rolledHit: adjustedAttack?.hit ?? rolledHitBase,
        total: adjustedAttack?.total ?? roll + bonus,
    };
}

export function judgeHit(
    { state, target, pseudoAttack }: AttackCtx,
    pre: Pick<ReturnType<typeof rollSpellAttack>, 'ac' | 'targetExtra'>,
    rolled: ReturnType<typeof adjustRolled>
) {
    const { flow, caster } = state;

    const id = target.basicInfo.id;

    const { roll, natural, fumble, rolledHit, total } = rolled;

    const adjacentCrit =
        rolledHit &&
        !natural &&
        autoCritsAdjacent({
            participants: flow.ps,
            attacker: casterNow(state),
            target,
            attack: pseudoAttack,
            map: flow.ctx.map,
            targetExtra: state.actionModifiers[id],
        });

    const immune =
        rolledHit &&
        (natural || adjacentCrit) &&
        cancelCritIfImmune(
            { isCritical: true },
            flow.ps,
            id,
            state.actionModifiers[id]
        ).cancelled;

    const crit = !immune && (natural || adjacentCrit);

    const reacted =
        rolledHit && !crit
            ? reactToHit(flow, {
                  attackerId: caster.basicInfo.id,
                  targetId: id,
                  attackKind: attackKindOf(pseudoAttack.type),
                  spellAttack: true,
                  total,
                  defense: pre.ac,
                  fumble,
                  targetExtra: pre.targetExtra,
              })
            : null;

    const hit = reacted ? reacted.isHit : rolledHit;

    const finalAc = reacted ? reacted.defense : pre.ac;

    state.attacks.push({
        participantId: id,
        roll,
        total,
        ac: finalAc,
        hit,
        crit: hit && crit,
    });

    return { adjacentCrit, immune, crit, hit, finalAc };
}
