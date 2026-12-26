import { getP, put } from '@/lib/utils/battle/common/action-flow';
import { applyAnsweredDamage } from '@/lib/utils/battle/damage/answered-damage';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type {
    CastTestCtx,
    CastTestResult,
    RuleSystemTestedMagic,
} from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';

interface Settle {
    magic: RuleSystemTestedMagic;
    spellMagic: SpellMagic;
    cast: CastTestResult;
}

export function rollCastTest(
    magic: RuleSystemTestedMagic,
    ctx: Omit<CastTestCtx, 'presetRoll' | 'system'>,
    input: CastSpellParams['castTest']
): CastTestResult {
    const manual = !input?.serverRoll;

    return magic.castTest({
        ...ctx,
        ...(manual && input?.roll !== undefined && { presetRoll: input.roll }),
        ...(input?.system && { system: input.system }),
    });
}

export function affectedIds(state: SpellCastState): string[] {
    return [...state.outcomes]
        .filter(([, o]) => !o.skip && !o.resisted)
        .map(([id]) => id);
}

/** Lore attribute on the affected targets; only a successful cast reaches it. */
export function applyCastAttribute(
    state: SpellCastState,
    { magic, spellMagic }: Settle
): void {
    const r = magic.attribute(
        state.flow.ps,
        affectedIds(state),
        spellMagic,
        state.flow.ctx.round,
        state.flow.ctx.rules,
        {
            sl: state.castMargin,
            casterId: state.caster.basicInfo.id,
            rng: state.rng,
            map: state.flow.ctx.map,
            effects: state.spell.definition.effects,
            woundedIds: Object.entries(state.dealtTo ?? {})
                .filter(([, n]) => n > 0)
                .map(([id]) => id),
        }
    );

    state.flow.ps = r.participants;
    state.flow.messages.push(...r.messages);
}

/** The cast test went wrong in a system-specific way (a table or a penalty follows) */
export const castMishap = (cast: CastTestResult) => cast.miscast;

/** After the cost is paid: the system's spent resource is applied, then the mishap (if any) lands on the caster. */
export function settleCastTest(
    state: SpellCastState,
    { magic, cast }: Settle
): void {
    const casterId = state.caster.basicInfo.id;

    if (cast.casterUpdate)
        put(
            state.flow,
            cast.casterUpdate(
                getP(state.flow, casterId),
                state.finalTargets && { targets: state.finalTargets }
            )
        );

    const mishap = castMishap(cast);

    if (!mishap) return;

    const r = magic.miscast(state.flow.ps, casterId, mishap, {
        round: state.flow.ctx.round,
        rng: state.rng,
        rules: state.flow.ctx.rules,
        applyDamage: applyAnsweredDamage,
    });

    state.flow.ps = r.participants;
    state.flow.messages.push(...r.messages);
    state.touchedIds.add(casterId);
}
