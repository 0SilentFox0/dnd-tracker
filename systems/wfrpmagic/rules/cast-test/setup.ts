import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import {
    editionOf,
    FORTUNE_INPUT,
    resolveModeSources,
    selfSlMod,
    WFRP_TEST_GROUPS,
    wfrpTestBonus,
} from '@/systems/wfrp/rules/public';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import { armourSl } from '@/systems/wfrpmagic/rules/armour';
import { incomingCastSl, wfrpCastModSl } from '@/systems/wfrpmagic/rules/cast-mod';
import {
    castTargetOf,
    isPrayerKind,
    prayTargetOf,
} from '@/systems/wfrpmagic/rules/cast-test/targets';
import { CAST_SKILL, PRAY_SKILL } from '@/systems/wfrpmagic/rules/constants';

export function castSetup(ctx: CastTestCtx) {
    const { caster, magic } = ctx;

    const prayer = isPrayerKind(magic.kind);

    const target = prayer
        ? prayTargetOf(caster, ctx.rules)
        : castTargetOf(caster, ctx.rules);

    const channelled = prayer ? 0 : (magicState(caster).channelledSl ?? 0);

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

    const ps = ctx.participants ?? [caster];

    const casterId = caster.basicInfo.id;

    const bonus = wfrpTestBonus(
        [...ps],
        casterId,
        prayer
            ? { skill: PRAY_SKILL.key, characteristic: 'fel' }
            : {
                  skill: CAST_SKILL.key,
                  spec: CAST_SKILL.spec,
                  characteristic: 'int',
                  groups: [WFRP_TEST_GROUPS.magick],
              },
        { rules: ctx.rules, map: ctx.map }
    );

    const modeOf = resolveModeSources({
        advantage: (edge && reverse ? 1 : 0) + (bonus.modes.advantage ?? 0),
        disadvantage: bonus.modes.disadvantage ?? 0,
    });

    const slModifier =
        channelled -
        armour +
        selfSlMod(caster, edition) +
        (edge && !reverse ? 1 : 0) +
        modeOf.slMod +
        bonus.sl +
        wfrpCastModSl(ps, casterId, 'outgoing') +
        incomingCastSl(ps, {
            occupants: ctx.occupants,
            targets: ctx.targets,
            map: ctx.map,
            rules: ctx.rules,
        });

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
