import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { bonus } from '@/systems/wfrp/rules/characteristics/derive';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import type { CastRoll } from '@/systems/wfrp/rules/magic/cast-test/roll';
import type { CastSetup } from '@/systems/wfrp/rules/magic/cast-test/setup';
import {
    CRIT_BONUS_DEFAULT,
    MAJOR_MISCAST_ROLLS,
    MAX_OVERCAST_STEPS,
    NO_OVERCAST_KINDS,
    OVERCAST_SL_STEP,
} from '@/systems/wfrp/rules/magic/constants';
import {
    allowedOvercast,
    overcastDamage,
    overcastTotal,
    overcastValue,
    trimOvercast,
} from '@/systems/wfrp/rules/magic/overcast';
import { prayerSteps } from '@/systems/wfrp/rules/magic/prayer-overcast';
import { type CritBonus } from '@/systems/wfrp/rules/percentile/fortune';
import { wfrpState } from '@/systems/wfrp/rules/state';

export function miscastOf(ctx: CastTestCtx, s: CastSetup, r: CastRoll) {
    const { test, fumbled, critical } = r;

    const sin = wfrpState(ctx.caster).sin ?? 0;

    const wrath = s.canon
        ? fumbled || (sin > 0 && test.roll % 10 <= sin)
        : test.doubles && sin > 0 && test.roll % 10 <= sin;

    const malignant = wfrpState(ctx.caster).malignant === true;

    const canonMiscast =
        fumbled || critical ? (malignant ? 'major' : 'minor') : null;

    const legacyMiscast = MAJOR_MISCAST_ROLLS.has(test.roll)
        ? 'major'
        : test.doubles
          ? 'minor'
          : null;

    return s.prayer
        ? wrath
            ? 'wrath'
            : null
        : s.canon
          ? canonMiscast
          : legacyMiscast;
}

export function critBonusOf(s: CastSetup, r: CastRoll): CritBonus | undefined {
    return s.canon && r.critical
        ? (s.fortuneInput?.critBonus ?? CRIT_BONUS_DEFAULT)
        : undefined;
}

export function overcastOf(
    ctx: CastTestCtx,
    s: CastSetup,
    r: CastRoll,
    critBonus: CritBonus | undefined
) {
    const { magic, caster } = ctx;

    const { canon, prayer, cn } = s;

    const { test, success } = r;

    const overcastAllowed = canon
        ? success && (prayer || !NO_OVERCAST_KINDS.has(magic.kind))
        : success &&
          magic.overcast !== null &&
          !NO_OVERCAST_KINDS.has(magic.kind);

    const overcastBudget = Math.min(
        bonus(participantChars(caster), 'int') +
            bonus(participantChars(caster), 'wp'),
        Math.max(0, test.sl - cn) +
            (critBonus === 'totalPower' ? Math.floor(test.roll / 10) : 0)
    );

    const declared =
        canon && !prayer && overcastAllowed
            ? allowedOvercast(s.fortuneInput?.overcast ?? {}, !!magic.missile)
            : {};

    const declaredSl = overcastTotal(declared);

    const spread =
        declaredSl > 0 ? trimOvercast(declared, overcastBudget) : undefined;

    const steps = !overcastAllowed
        ? 0
        : canon && prayer
          ? prayerSteps(test.sl)
          : canon
            ? spread
                ? overcastDamage(spread)
                : magic.missile
                  ? overcastValue('damage', overcastBudget)
                  : 0
            : Math.min(
                  MAX_OVERCAST_STEPS,
                  Math.max(0, Math.floor((test.sl - cn) / OVERCAST_SL_STEP))
              );

    return { steps, spread, declaredSl, budget: overcastBudget };
}

export type CastOvercast = ReturnType<typeof overcastOf>;
