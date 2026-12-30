import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    finishRun,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
import {
    absorbEffect,
    newState,
} from '@/lib/utils/abilities/engine/core/run/run-state';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { runBranch } from '@/lib/utils/abilities/registry/effects/branch';
import { veilOf } from '@/lib/utils/abilities/registry/effects/check';
import type { EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import { put } from '@/lib/utils/battle/common/action-flow';
import {
    abilityOf,
    type SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { layerRollDue, throwLayerRoll } from '@/lib/utils/battle/spell/pay/roll';
import { type CastShare, halvable } from '@/lib/utils/battle/spell/pay/share';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { LogLine } from '@/types/text';

export type LayerFail = NonNullable<MagicLayersRules['roll']>['onFail'];

export interface LayerRollOutcome {
    passed: boolean;
    lines: LogLine[];
    onFail?: { cost: CastShare; effects: LayerFail['effects'] };
}

/** Null when the cast asks for no roll of the campaign */
export function layerRoll(
    state: SpellCastState,
    params: CastSpellParams
): LayerRollOutcome | null {
    const level = Math.max(state.castLevel, state.spell.level);

    const roll = params.dryRun
        ? null
        : layerRollDue(params.rules, state.caster, level, params);

    if (!roll) return null;

    const { passed, total, target } = throwLayerRoll(
        params.rules,
        state.caster,
        level,
        state.flow.ctx.rng,
        roll.rolls === 'player' ? params.castTest?.roll : undefined
    );

    const { name } = state.caster.basicInfo;

    const line = textRef(`battleLog.magic.roll${passed ? 'Passed' : 'Failed'}`, {
        name,
        total,
        target,
        ...veilOf(params.rules, { bonus: roll.bonus }),
    });

    if (passed) return { passed, lines: [line] };

    const { cost, effects } = roll.onFail;

    const paid = halvable(
        cost,
        state.caster,
        params.slotKey,
        state.spell,
        params.rules
    );

    return {
        passed,
        lines: [line, textRef('battleLog.magic.failCost', { name, cost: paid })],
        onFail: { cost, effects },
    };
}

/** The consequences run like the branch of a check, on the caster unless an effect names another target */
export function runLayerFail(
    state: SpellCastState,
    effects: LayerFail['effects']
): void {
    const { flow, spell, caster } = state;

    const casterId = caster.basicInfo.id;

    // nothing was resolved: only the consequences may have felled anyone, and their run settles that
    state.touchedIds.clear();

    if (effects.length === 0) return;

    const ability = {
        ...abilityOf(spell),
        id: `magic-roll-${spell.id}`,
        key: `magic-roll:${spell.id}`,
        effects,
    };

    const result: EffectApplyResult = { participants: flow.ps, messages: [] };

    runBranch(
        {
            participants: flow.ps,
            ability,
            effectIndex: 0,
            ownerId: casterId,
            effect: effects[0]!,
            targetIds: [casterId],
            event: {
                type: 'spellCast',
                phase: 'after',
                actorId: casterId,
                targetIds: [casterId],
                ...state.info,
            },
            ctx: flow.ctx,
        },
        effects,
        [casterId],
        result,
        applyEffect
    );

    const run = newState(flow.ps);

    absorbEffect(run, result, ability, flow.ctx, runAbilities);

    const done = finishRun(run, flow.ctx);

    for (const p of done.participants) put(flow, p);

    flow.messages.push(...done.messages);
    flow.summons.push(...done.summons);
}
