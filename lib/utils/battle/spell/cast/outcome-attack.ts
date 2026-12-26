import {
    adjustRolled,
    type AttackCtx,
    attackRollOf,
    buildPseudoAttack,
    judgeHit,
    rollSpellAttack,
} from './spell-attack-roll';

import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import {
    activeEffectIds,
    consumeAttackEffects,
} from '@/lib/utils/battle/attack/consume-effects';
import { critDoublesDice } from '@/lib/utils/battle/attack/crit-dice';
import {
    critCatalogOf,
    critRulesOf,
} from '@/lib/utils/battle/attack/crit-rules';
import {
    applyAttackCritToFlow,
    critFlavorIndex,
    critNameRef,
} from '@/lib/utils/battle/attack/critical';
import { fire } from '@/lib/utils/battle/common/action-flow';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import {
    SKIPPED,
    UNAFFECTED,
} from '@/lib/utils/battle/spell/cast/outcome-shared';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { rollGroups } from '@/lib/utils/common/dice';
import { pick } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { CriticalEffect, CritKind } from '@/types/battle-crits';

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

    const critDie =
        type === 'additional_damage'
            ? rollGroups([{ count: 1, size: 6 }], state.rng)[0]
            : 0;

    return {
        critExtra: critExtra + critDie,
        critDie,
        doubled: doublesDice && !maxed,
    };
}

function logAttackCrit({ state, target }: AttackCtx, effect: CriticalEffect) {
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

    const existedBefore = activeEffectIds(flow.ps);

    const weakened = findEffectMarker(
        findParticipant(flow.ps, state.caster.basicInfo.id) ?? state.caster,
        'weakened_next_hit'
    );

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

    const { critExtra, critDie, doubled } = critExtraDamage(
        state,
        type,
        hit,
        crit
    );

    logAttackResult(ctx, { pre, rolled, judged, doubled, effect });

    flow.ps = consumeAttackEffects(flow.ps, {
        attackerId: state.caster.basicInfo.id,
        targetId: target.basicInfo.id,
        hit,
        existedBefore,
    });

    if (!hit) return missOutcome(ctx, raceMultiplier);

    return {
        skip: false,
        factor: 1,
        raceMultiplier:
            raceMultiplier *
            (type === 'double_damage' ? 2 : 1) *
            (weakened?.value ?? 1),
        ...(critExtra > 0 && { critExtra }),
        ...(critDie > 0 && { critDie }),
        ...(type === 'max_damage' && { maxDice: true }),
        attack: { kind: attackKindOf(ctx.pseudoAttack.type), crit },
    };
}
