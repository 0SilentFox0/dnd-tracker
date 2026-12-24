import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/usage';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { autoCritsAdjacent } from '@/lib/utils/battle/attack/adjacent-crit';
import {
    forcedRollMode,
    rollModeReasons,
} from '@/lib/utils/battle/attack/bonus';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit-dice';
import { cancelCritIfImmune } from '@/lib/utils/battle/attack/crit-immunity';
import {
    critCatalogOf,
    critRulesOf,
} from '@/lib/utils/battle/attack/crit-rules';
import { critThresholdOf } from '@/lib/utils/battle/attack/crit-threshold';
import {
    applyAttackCritToFlow,
    critFlavorIndex,
    critNameRef,
} from '@/lib/utils/battle/attack/critical';
import { fire } from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { diceBonusLine } from '@/lib/utils/battle/common/dice-bonus-line';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { reactToHit } from '@/lib/utils/battle/reaction/hit-against';
import { spellAttackType } from '@/lib/utils/battle/spell/attack-type';
import { castCover } from '@/lib/utils/battle/spell/cast/cover';
import {
    SKIPPED,
    UNAFFECTED,
} from '@/lib/utils/battle/spell/cast/outcome-shared';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { spellAttackBonus } from '@/lib/utils/battle/spell/power';
import { castingAbilityOf } from '@/lib/utils/battle/spell/save-dc';
import { rollGroups } from '@/lib/utils/common/dice';
import { pick } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { CriticalEffect, CritKind } from '@/types/battle-crits';

interface AttackCtx {
    state: SpellCastState;
    target: BattleParticipant;
    pseudoAttack: BattleAttack;
}

function pickAttackCrit(
    state: SpellCastState,
    id: string,
    kind: CritKind
): CriticalEffect | undefined {
    const { flow, caster } = state;

    const info = {
        source: 'attack',
        kind,
        actorId: caster.basicInfo.id,
        targetId: id,
    } as const;

    if (flow.ctx.crit) return flow.ctx.crit(info);

    const options = critCatalogOf(flow.ctx.rules)?.effects('attack', kind);

    return options && pick(state.rng, options);
}

function buildPseudoAttack(state: SpellCastState): BattleAttack {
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

function rollSpellAttack({ state, target, pseudoAttack }: AttackCtx) {
    const { flow, caster, spell } = state;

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

function attackRollOf(state: SpellCastState) {
    return ruleSystemOf(state.flow.ctx.rules).magic.attackRoll;
}

function adjustRolled(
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

function judgeHit(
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
            attacker: caster,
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

function critExtraDamage(
    state: SpellCastState,
    type: CriticalEffect['effect']['type'] | undefined,
    hit: boolean,
    crit: boolean
) {
    const { flow } = state;

    const doublesDice =
        hit && critDoublesDice(flow.ctx.rules, crit) && state.diceCount > 0;

    const maxed = type === 'max_damage' && state.diceCount > 0;

    let critExtra = 0;

    if (maxed)
        critExtra = Math.max(
            0,
            state.diceCount * state.diceSides -
                state.diceRolls.reduce((a, b) => a + b, 0)
        );
    else if (doublesDice)
        critExtra = rollGroups(
            [{ count: state.diceCount, size: state.diceSides }],
            state.rng
        ).reduce((a, b) => a + b, 0);

    if (type === 'additional_damage')
        critExtra += rollGroups([{ count: 1, size: 6 }], state.rng)[0];

    return { critExtra, doubled: doublesDice && !maxed };
}

function logAttackCrit(
    { state, target }: AttackCtx,
    effect: CriticalEffect
) {
    const { flow, caster, spell } = state;

    const id = target.basicInfo.id;

    const flavorIndex = critFlavorIndex(effect, {
        battleId: state.battleId,
        round: flow.ctx.round,
        attackerId: caster.basicInfo.id,
        targetId: id,
        suffix: 's',
    });

    const flavor = dynamicTextRef(
        `battleTerms.crits.attack.${effect.type}.${effect.id}.flavor.${flavorIndex}`,
        { attacker: caster.basicInfo.name, target: target.basicInfo.name }
    );

    flow.messages.push(
        textRef('battleLog.spell.saveCrit', {
            target: target.basicInfo.name,
            effect: critNameRef(effect),
            flavor,
        })
    );

    applyAttackCritToFlow(
        flow,
        effect,
        { attackerId: caster.basicInfo.id, targetId: id },
        { offTurn: spell.definition.cost === 'reaction' }
    );
}

function logAttackResult(
    ctx: AttackCtx,
    data: {
        pre: ReturnType<typeof rollSpellAttack>;
        rolled: ReturnType<typeof adjustRolled>;
        judged: ReturnType<typeof judgeHit>;
        doubled: boolean;
        effect: CriticalEffect | undefined;
    }
) {
    const { flow } = ctx.state;

    const { pre, rolled, judged, doubled, effect } = data;

    const { adjacentCrit, immune, crit, hit, finalAc } = judged;

    const note =
        pre.mode !== 'normal'
            ? textRef('battleActions.spell.rollNote', {
                  mode: pre.mode,
                  rolls: rolled.rolls.join('/'),
              })
            : '';

    const line = textRef('battleActions.spell.attack', {
        name: ctx.target.basicInfo.name,
        roll: rolled.roll,
        bonus: pre.bonus,
        total: rolled.total,
        ac: finalAc,
        note,
    });

    if (adjacentCrit && !immune)
        flow.messages.push(textRef('battleLog.crit.adjacent'));

    if (immune) flow.messages.push(textRef('battleLog.crit.cancelled'));

    flow.messages.push(
        textRef(
            !hit
                ? 'battleActions.spell.attackMiss'
                : crit
                  ? doubled
                      ? 'battleActions.spell.attackCritDouble'
                      : 'battleActions.spell.attackCrit'
                  : 'battleActions.spell.attackHit',
            { line }
        )
    );

    if (effect) logAttackCrit(ctx, effect);
}

function missOutcome(ctx: AttackCtx, raceMultiplier: number): Outcome {
    const { state, pseudoAttack } = ctx;

    const { flow, caster, spell } = state;

    fire(flow, {
        type: 'miss',
        actorId: caster.basicInfo.id,
        targetId: ctx.target.basicInfo.id,
        attackKind: attackKindOf(pseudoAttack.type),
        spellId: spell.id,
    });

    return spell.definition.resolution.kind === 'attack' &&
        spell.definition.resolution.halfOnMiss
        ? { ...UNAFFECTED, raceMultiplier, halfMiss: true }
        : SKIPPED;
}

export function resolveSpellAttack(
    state: SpellCastState,
    target: BattleParticipant,
    raceMultiplier: number
): Outcome {
    const { flow } = state;

    const attackRoll = attackRollOf(state);

    // system rule: a base without magic.attackRoll auto-hits, and the log says so
    if (!attackRoll) {
        flow.messages.push(
            textRef('battleActions.spell.attackAuto', {
                name: target.basicInfo.name,
            })
        );

        return { skip: false, factor: 1, raceMultiplier };
    }

    const ctx: AttackCtx = {
        state,
        target,
        pseudoAttack: buildPseudoAttack(state),
    };

    const pre = rollSpellAttack(ctx);

    const rolled = adjustRolled(ctx, pre, attackRoll);

    const judged = judgeHit(ctx, pre, rolled);

    const { crit, hit } = judged;

    const kind: CritKind | null =
        crit && hit ? 'success' : rolled.fumble ? 'fail' : null;

    const effect =
        kind && critRulesOf(flow.ctx.rules).effects
            ? pickAttackCrit(state, target.basicInfo.id, kind)
            : undefined;

    const type = effect?.effect.type;

    const { critExtra, doubled } = critExtraDamage(state, type, hit, crit);

    logAttackResult(ctx, { pre, rolled, judged, doubled, effect });

    if (!hit) return missOutcome(ctx, raceMultiplier);

    return {
        skip: false,
        factor: 1,
        raceMultiplier: raceMultiplier * (type === 'double_damage' ? 2 : 1),
        ...(critExtra > 0 && { critExtra }),
        attack: { kind: attackKindOf(ctx.pseudoAttack.type), crit },
    };
}
