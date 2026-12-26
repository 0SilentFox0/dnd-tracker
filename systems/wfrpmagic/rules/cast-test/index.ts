import { BattleRuleError } from '@/lib/utils/battle/kit';
import type {
    CastTestCtx,
    CastTestResult,
} from '@/lib/utils/rules/systems/types';
import {
    ACTION_SLOT,
    isInvisible,
    WFRP_ERRORS,
    withoutInvisibility,
} from '@/systems/wfrp/rules/public';
import {
    critBonusOf,
    miscastOf,
    overcastOf,
} from '@/systems/wfrpmagic/rules/cast-test/outcome';
import {
    casterUpdateOf,
    castLines,
} from '@/systems/wfrpmagic/rules/cast-test/report';
import { rollCast } from '@/systems/wfrpmagic/rules/cast-test/roll';
import { castSetup } from '@/systems/wfrpmagic/rules/cast-test/setup';
import { canonOvercastDamage } from '@/systems/wfrpmagic/rules/cast-test/targets';
import { fortuneGateBlocked } from '@/systems/wfrpmagic/rules/fortune-spell';
import { overcastExtension } from '@/systems/wfrpmagic/rules/overcast/overcast';
import { prayerExtension, prayerOvercast } from '@/systems/wfrpmagic/rules/overcast/prayer-overcast';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export {
    castCnOf,
    castTargetOf,
    isPrayerKind,
    prayTargetOf,
    wfrpDeclaredExtension,
} from '@/systems/wfrpmagic/rules/cast-test/targets';

export function wfrpCastTest(ctx: CastTestCtx): CastTestResult {
    const { magic } = ctx;

    if (fortuneGateBlocked(ctx.caster, ctx.spell.definition?.effects))
        throw new BattleRuleError('action_rejected', WFRP_ERRORS.FORTUNE_NOT_ZERO);

    const s = castSetup(ctx);

    const r = rollCast(ctx, s);

    const { test, fortune, success, fumbled, critical } = r;

    const miscast = miscastOf(ctx, s, r);

    const critBonus = critBonusOf(s, r);

    const over = overcastOf(ctx, s, r, critBonus);

    const outcome = success
        ? critical
            ? 'critical'
            : 'success'
        : fumbled
          ? 'fumble'
          : 'failure';

    const casterUpdate = casterUpdateOf(ctx, s, r, critBonus);

    return {
        success,
        margin: test.sl,
        overcastSteps: over.steps,
        ...(s.canon && {
            overcastDamage: canonOvercastDamage(
                s.prayer,
                magic,
                test.sl,
                over.steps
            ),
        }),
        ...(over.spread && { extension: overcastExtension(over.spread) }),
        ...(s.canon &&
            s.prayer &&
            over.steps > 0 && {
                extension: prayerExtension(
                    magic.kind,
                    over.steps,
                    s.fortuneInput,
                    ctx.targeting
                ),
            }),
        miscast,
        details: ACTION_SLOT.write({
            cast: {
                roll: test.roll,
                target: test.target,
                sl: test.sl,
                cn: s.cn,
                channelled: s.channelled,
                armourSl: s.armour,
                doubles: test.doubles,
                outcome,
                overcastSteps: over.steps,
                miscast,
                ...(critBonus && { critBonus }),
                ...(s.canon &&
                    s.prayer &&
                    over.steps > 0 && {
                        prayerOvercast: prayerOvercast(
                            magic.kind,
                            over.steps,
                            s.fortuneInput?.blessing
                        ),
                    }),
                ...(s.canon && { stepAvert: true as const }),
                ...(fortune && { fortune }),
            },
        }),
        lines: castLines(ctx, s, r, over),
        ...((casterUpdate || isInvisible(ctx.caster)) && {
            casterUpdate: (p: BattleParticipant, final?: { targets: readonly GridPoint[] }) =>
                withoutInvisibility(casterUpdate ? casterUpdate(p, final) : p),
        }),
    };
}
