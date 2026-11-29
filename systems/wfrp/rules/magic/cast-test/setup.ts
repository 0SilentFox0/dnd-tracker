import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { selfSlMod } from '@/systems/wfrp/rules/conditions/test-mod';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { armourSl } from '@/systems/wfrp/rules/magic/armour';
import {
    castTargetOf,
    isPrayerKind,
    prayTargetOf,
} from '@/systems/wfrp/rules/magic/cast-test/targets';
import { resolveModeSources } from '@/systems/wfrp/rules/percentile/advantage';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune';
import { wfrpState } from '@/systems/wfrp/rules/state';

export function castSetup(ctx: CastTestCtx) {
    const { caster, magic } = ctx;

    const prayer = isPrayerKind(magic.kind);

    const target = prayer
        ? prayTargetOf(caster, ctx.rules)
        : castTargetOf(caster, ctx.rules);

    const channelled = prayer ? 0 : (wfrpState(caster).channelledSl ?? 0);

    const edition = editionOf(ctx.rules);

    const canon = edition.magicModel === 'canon5e';

    const armour = prayer ? 0 : armourSl(caster, edition);

    const petty = magic.kind === 'petty';

    const cn =
        magic.kind === 'blessing' || (canon && (petty || prayer))
            ? 0
            : magic.cn;

    const fortuneInput = FORTUNE_INPUT.read(ctx.system);

    const reverse = edition.advantageModel === 'reverse';

    const edge = fortuneInput?.kind === 'sl';

    const modeOf = resolveModeSources({ advantage: edge && reverse ? 1 : 0 });

    const slModifier =
        channelled -
        armour +
        selfSlMod(caster, edition) +
        (edge && !reverse ? 1 : 0) +
        modeOf.slMod;

    return {
        prayer,
        target,
        channelled,
        edition,
        canon,
        armour,
        petty,
        cn,
        fortuneInput,
        reverse,
        modeOf,
        slModifier,
    };
}

export type CastSetup = ReturnType<typeof castSetup>;
