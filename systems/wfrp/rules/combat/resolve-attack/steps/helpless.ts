import { textRef } from '@/lib/utils/battle/kit';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { helplessKillsOf } from '@/systems/wfrp/rules/combat/attack-mods/helpless';
import { asLocation } from '@/systems/wfrp/rules/combat/damage/location';
import {
    detailsOf,
    toResult,
} from '@/systems/wfrp/rules/combat/resolve-attack/result';
import type { AttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { attackerTargetOf } from '@/systems/wfrp/rules/combat/resolve-attack/targets';
import { type EditionProfile } from '@/systems/wfrp/rules/edition';
import { resolvePercentileTest } from '@/systems/wfrp/rules/percentile';
import type { PercentileAttackDetails } from '@/systems/wfrp/rules/percentile/details';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { isSuccess } from '@/systems/wfrp/rules/percentile/psych-test';

interface HelplessInput {
    edition: EditionProfile;
    target: number;
    split: boolean;
    calledShot?: string;
}

// Melee and Point Blank attacks on a helpless target hit; the attacker picks the roll, 01 by default (p166)
export function resolveHelpless(
    ctx: ResolveAttackCtx,
    { edition, target, split, calledShot }: HelplessInput
): ResolvedAttack {
    const roll = FORTUNE_INPUT.read(ctx.system)?.mods?.helplessRoll ?? 1;

    const test = resolvePercentileTest({
        target,
        slModel: edition.slModel,
        doubles: true,
        presetRoll: roll,
        rng: ctx.rng,
    });

    const shaped = isSuccess(test.outcome)
        ? test
        : { ...test, outcome: 'success' as const, sl: 0 };

    const critical = shaped.outcome === 'critical';

    const kills = helplessKillsOf(ctx.rules);

    const name = ctx.target.basicInfo.name;

    const resolved = toResult(
        ctx,
        detailsOf(
            shaped,
            shaped.sl,
            {
                ...(critical &&
                    calledShot && {
                        location: split ? calledShot : asLocation(calledShot),
                    }),
                mods: [{ key: 'helpless', sl: 0 }],
            } as Partial<PercentileAttackDetails>,
            split,
            false
        ),
        true,
        { spent: false, gainedBy: null }
    );

    if (!kills) return resolved;

    return {
        ...resolved,
        lines: [
            ...resolved.lines,
            textRef('battleWfrp.log.helplessKill', {
                name: ctx.attacker.basicInfo.name,
                target: name,
            }),
        ],
    };
}

export const resolveHelplessFor = (s: AttackSetup) =>
    resolveHelpless(s.ctx, {
        edition: s.edition,
        target:
            attackerTargetOf(
                s.ctx.attacker,
                s.ctx.attack,
                s.edition,
                s.use?.target
            ) + s.toHit,
        split: s.split,
        calledShot: s.calledLocation,
    });
