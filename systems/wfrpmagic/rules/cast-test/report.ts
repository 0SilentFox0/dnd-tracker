import { textRef } from '@/lib/utils/battle/kit';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import {
    type CritBonus,
    loseMomentum,
    spentFor,
    withoutFreeReroll,
    withWfrpState,
} from '@/systems/wfrp/rules/public';
import type { CastOvercast } from '@/systems/wfrpmagic/rules/cast-test/outcome';
import type { CastRoll } from '@/systems/wfrpmagic/rules/cast-test/roll';
import type { CastSetup } from '@/systems/wfrpmagic/rules/cast-test/setup';
import {
    applyFortuneGains,
    fortuneGainsOf,
} from '@/systems/wfrpmagic/rules/fortune-spell';
import { withMagicState } from '@/systems/wfrpmagic/rules/state';
import { warWizardWaiver } from '@/systems/wfrpmagic/rules/war-wizard';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export function castLines(
    ctx: CastTestCtx,
    s: CastSetup,
    r: CastRoll,
    over: CastOvercast
) {
    const { caster, spell } = ctx;

    const { test, fortune, free, success, critical } = r;

    const params = {
        name: caster.basicInfo.name,
        spell: spell.name,
        roll: test.roll,
        target: test.target,
        sl: test.sl,
        cn: s.cn,
    };

    const lines = [
        textRef(
            critical && success
                ? 'wfrpMagic.log.castCritical'
                : success
                  ? 'wfrpMagic.log.castSuccess'
                  : 'wfrpMagic.log.castFail',
            params
        ),
    ];

    if (free)
        lines.push(
            textRef('battleWfrp.log.freeReroll', {
                name: caster.basicInfo.name,
                first: free.firstRoll,
            })
        );

    if (fortune)
        lines.push(
            textRef(
                fortune.kind === 'reroll' && fortune.spent > 1
                    ? 'battleWfrp.log.fortuneRerolls'
                    : fortune.kind === 'reroll'
                      ? 'battleWfrp.log.fortuneReroll'
                      : fortune.kind === 'notFail'
                        ? 'battleWfrp.log.fateNotFail'
                        : s.reverse
                          ? 'battleWfrp.log.fortuneAdvantage'
                          : 'battleWfrp.log.fortuneSl',
                {
                    name: caster.basicInfo.name,
                    first: fortune.firstRoll ?? 0,
                    rolls: fortune.spent,
                }
            )
        );

    if (over.spread && over.declaredSl > over.budget)
        lines.push(
            textRef('wfrpMagic.log.overcastTrimmed', {
                name: caster.basicInfo.name,
                declared: over.declaredSl,
                available: over.budget,
            })
        );

    return lines;
}

export function casterUpdateOf(
    ctx: CastTestCtx,
    s: CastSetup,
    r: CastRoll,
    critBonus: CritBonus | undefined
) {
    const { canon, channelled } = s;

    const { test, fortune, free, success } = r;

    const spendFortune = Boolean(fortune);

    const dropChannelled = channelled > 0;

    const markCast = s.edition.momentumModel === 'participant';

    const remember = canon && success;

    const warWizard = warWizardWaiver(ctx.caster, ctx.magic, ctx.rules);

    const gains = success
        ? fortuneGainsOf(ctx.spell.definition?.effects, ctx.caster, {
              sl: test.sl,
              round: ctx.round,
              rules: ctx.rules,
              rng: ctx.rng,
          })
        : [];

    return spendFortune ||
        free ||
        dropChannelled ||
        markCast ||
        remember ||
        warWizard ||
        canon ||
        gains.length > 0
        ? (p: BattleParticipant, final?: { targets: readonly GridPoint[] }) => {
              const landed = final?.targets ?? ctx.targets;

              const spent = fortune
                  ? spentFor(p, fortune.kind, fortune.spent)
                  : {};

              const base = free ? withoutFreeReroll(p, 'failedTest') : p;

              const paid = withWfrpState(
                  warWizard ? loseMomentum(base) : base,
                  {
                      ...applyFortuneGains(p, spent, gains),
                      ...(canon && { aim: undefined }),
                      ...(markCast && { lastHand: 'cast' as const }),
                  }
              );

              return withMagicState(paid, {
                  ...(dropChannelled && { channelledSl: undefined }),
                  ...(warWizard && { noMagicThisTurn: true as const }),
                  ...(remember && {
                      lastCast: {
                          spell: ctx.spell.name,
                          sl: test.sl,
                          ...(ctx.at && { at: ctx.at }),
                          ...(landed?.length && { targets: [...landed] }),
                          ...(critBonus && { critBonus }),
                      },
                  }),
              });
          }
        : undefined;
}
