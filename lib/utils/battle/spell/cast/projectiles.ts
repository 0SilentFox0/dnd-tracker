import {
    isPerTarget,
    readsEventDamage,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import {
    applyHit,
    fireSpellHit,
} from '@/lib/utils/battle/spell/cast/hit/effects';
import { weakerOf } from '@/lib/utils/battle/spell/cast/hit/suppression-roll';
import { resolveOutcome } from '@/lib/utils/battle/spell/cast/outcome/outcome';
import { casterNow } from '@/lib/utils/battle/spell/cast/outcome/spell-attack-roll';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { computeSpellPower } from '@/lib/utils/battle/spell/numbers/power';

export function projectileShots(
    targeting: object,
    shots: string[],
    rolls: number[]
): string[] | undefined {
    return 'projectiles' in targeting &&
        targeting.projectiles &&
        shots.length > 0 &&
        rolls.length > 0 &&
        rolls.length % shots.length === 0
        ? shots
        : undefined;
}

export function runProjectiles(
    state: SpellCastState,
    shots: string[]
): Outcome[] {
    const { flow, spell, caster } = state;

    const all = state.diceRolls;

    const per = all.length / shots.length;

    const saved = {
        power: state.power,
        diceCount: state.diceCount,
        attackRolls: state.attackRolls,
    };

    const outcomes = shots.map((id, index) => {
        const slice = all.slice(index * per, (index + 1) * per);

        state.diceRolls = slice;
        state.diceCount = per;
        state.power = computeSpellPower({
            caster: casterNow(state),
            rules: flow.ctx.rules,
            groupId: spell.groupId,
            rolls: slice,
            participants: flow.ps,
            extra: state.actionModifiers[caster.basicInfo.id],
            addAbilityMod: spell.definition.addAbilityMod,
            damageBonus:
                (spell.definition.damageBonus ?? 0) + state.extensionDamage ||
                undefined,
            spell,
            overcastDamage: state.extensionDamage,
            rng: state.rng,
            suppression: weakerOf(state.suppressionRoll),
        });
        state.attackRolls =
            shots.indexOf(id) === index ? saved.attackRolls : [];

        const outcome = resolveOutcome(state, id, true);

        state.outcomes.set(id, outcome);

        const dealtBefore = state.dealtTo?.[id] ?? 0;

        applyHit(
            state,
            id,
            index,
            (effect) => isPerTarget(effect) && !readsEventDamage(effect)
        );

        fireSpellHit(state, id, (state.dealtTo?.[id] ?? 0) - dealtBefore);

        return outcome;
    });

    state.diceRolls = all;
    state.diceCount = saved.diceCount;
    state.power = saved.power;
    state.attackRolls = saved.attackRolls;

    return outcomes;
}
