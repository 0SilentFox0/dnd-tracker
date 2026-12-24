import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/fate';
import type { CastSetup } from '@/systems/wfrp/rules/magic/cast-test/setup';
import {
    type PercentileTestResult,
    resolvePercentileTest,
} from '@/systems/wfrp/rules/percentile';
import {
    applyFortune,
    forcedOf,
} from '@/systems/wfrp/rules/percentile/fortune';
import { freeRerollOf } from '@/systems/wfrp/rules/percentile/free-reroll';

export function rollCast(ctx: CastTestCtx, s: CastSetup) {
    const { rng, presetRoll } = ctx;

    const { canon, channelled, cn, target, slModifier, modeOf, edition } = s;

    const forcedByFate = s.fortuneInput?.kind === 'notFail';

    const bareOf = (t: PercentileTestResult) =>
        canon && channelled > 0 && !forcedByFate
            ? resolvePercentileTest({
                  target,
                  slModifier: slModifier - channelled,
                  mode: modeOf.mode,
                  doubles: true,
                  slModel: edition.slModel,
                  rng,
                  presetRoll: t.rawRoll,
              })
            : t;

    // Channelled SL counts towards the test, but a fumble stays a fumble (p235)
    const testPassed = (t: PercentileTestResult) =>
        bareOf(t).outcome !== 'fumble' &&
        (t.outcome === 'success' || t.outcome === 'critical');

    const passes = (t: PercentileTestResult) => testPassed(t) && t.sl >= cn;

    const { result: test, fortune, free } = applyFortune(
        (preset) =>
            resolvePercentileTest({
                target,
                slModifier,
                mode: modeOf.mode,
                doubles: true,
                slModel: edition.slModel,
                rng,
                presetRoll: preset,
                forced: forcedOf(s.fortuneInput, cn),
            }),
        s.fortuneInput,
        passes,
        presetRoll,
        {
            repeat: fateSpendsOn(ctx.rules),
            free: freeRerollOf(ctx.caster, 'failedTest'),
        }
    );

    const success = passes(test);

    const bare = bareOf(test);

    const fumbled = canon
        ? bare.outcome === 'fumble'
        : test.outcome === 'fumble';

    // Critical Casting needs a passed test only: SL below CN still fails the spell (p235)
    const critical = canon
        ? testPassed(test) && test.outcome === 'critical' && !s.petty
        : success && test.outcome === 'critical';

    return { test, fortune, free, success, fumbled, critical };
}

export type CastRoll = ReturnType<typeof rollCast>;
