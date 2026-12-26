import { textRef } from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { refsOf } from '@/systems/wfrp/rules/combat/resolve-attack/result';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import {
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/conditions/test-mod';
import { type EditionProfile } from '@/systems/wfrp/rules/edition';
import { qualityBlackpowder } from '@/systems/wfrp/rules/equipment/quality-effects';
import { resolvePercentileTest } from '@/systems/wfrp/rules/percentile';
import { DIFFICULTY_SL } from '@/systems/wfrp/rules/percentile/difficulty';
import {
    coolTarget,
    isSuccess,
} from '@/systems/wfrp/rules/percentile/psych-test';
import {
    combatTestEdge,
    COOL_REF,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { isPsychImmune } from '@/systems/wfrp/rules/traits/psych-immune';
import type { BattleParticipant } from '@/types/battle';

export function withBlackpowder(
    ctx: ResolveAttackCtx,
    edition: EditionProfile,
    refs: ReturnType<typeof refsOf>,
    r: ResolvedAttack
): ResolvedAttack {
    const { target, attacker } = ctx;

    if (
        !qualityBlackpowder(refs, edition.gearModel) ||
        isPsychImmune(ctx.participants, target.basicInfo.id, ctx.rules)
    )
        return r;

    const test = combatTestEdge(
        ctx.participants,
        target,
        { ...COOL_REF, difficulty: 'average' },
        { map: ctx.map, rules: ctx.rules }
    );

    const t = resolvePercentileTest({
        target: coolTarget(target) + selfTestMod(target, 'test', edition),
        slModifier:
            DIFFICULTY_SL.average + selfSlMod(target, edition) + test.sl,
        mode: test.mode,
        unitsSl: test.unitsSl,
        slModel: edition.slModel,
        rng: ctx.rng,
    });

    const shockLine = textRef(
        isSuccess(t.outcome)
            ? 'battleWfrp.log.blackpowderPass'
            : 'battleWfrp.log.blackpowderFail',
        { name: target.basicInfo.name, roll: t.roll, sl: t.sl }
    );

    if (isSuccess(t.outcome)) return { ...r, lines: [...r.lines, shockLine] };

    const shock = (p: BattleParticipant) =>
        applyWfrpConditionTo(p, {
            rng: ctx.rng,
            key: 'broken',
            round: ctx.round ?? 0,
            edition,
            sourceName: attacker.basicInfo.name,
        });

    return {
        ...r,
        lines: [...r.lines, shockLine, ...shock(target).messages],
        targetUpdate: (p) => shock(r.targetUpdate?.(p) ?? p).participant,
    };
}
