import { type Ruleset } from '@/lib/utils/battle/kit';
import type {
    CastExtension,
    CastTestCtx,
} from '@/lib/utils/rules/systems/types';
import type {
    CastTargeting,
    SpellMagic,
    SpellMagicKind,
} from '@/lib/utils/spells/model/schema';
import {
    skillTarget,
    value,
} from '@/systems/wfrp/rules/characteristics/derive';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import { selfTestMod } from '@/systems/wfrp/rules/conditions/test-mod';
import { editionOf } from '@/systems/wfrp/rules/edition';
import {
    CAST_SKILL,
    NO_OVERCAST_KINDS,
    PRAY_SKILL,
    PRAYER_KINDS,
} from '@/systems/wfrp/rules/magic/constants';
import {
    allowedOvercast,
    overcastExtension,
} from '@/systems/wfrp/rules/magic/overcast';
import { prayerDeclared } from '@/systems/wfrp/rules/magic/prayer-overcast';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune';
import type { BattleParticipant } from '@/types/battle';

export function castTargetOf(
    caster: BattleParticipant,
    rules?: Ruleset
): number {
    const chars = participantChars(caster);

    return (
        (skillTarget(chars, CAST_SKILL.key, CAST_SKILL.spec)?.target ??
            value(chars, 'int')) + selfTestMod(caster, 'test', editionOf(rules))
    );
}

export function prayTargetOf(
    caster: BattleParticipant,
    rules?: Ruleset
): number {
    const chars = participantChars(caster);

    return (
        (skillTarget(chars, PRAY_SKILL.key)?.target ?? value(chars, 'fel')) +
        selfTestMod(caster, 'test', editionOf(rules))
    );
}

export function wfrpDeclaredExtension(ctx: {
    system?: Parameters<typeof FORTUNE_INPUT.read>[0];
    magic: SpellMagic;
    rules: Ruleset;
    targeting?: CastTargeting;
}): CastExtension | undefined {
    const { magic } = ctx;

    if (editionOf(ctx.rules).magicModel !== 'canon5e') return undefined;

    const input = FORTUNE_INPUT.read(ctx.system);

    if (PRAYER_KINDS.has(magic.kind))
        return input?.prayer
            ? prayerDeclared(magic.kind, input.prayer, ctx.targeting)
            : undefined;

    if (NO_OVERCAST_KINDS.has(magic.kind)) return undefined;

    const declared = input?.overcast;

    return declared
        ? overcastExtension(allowedOvercast(declared, !!magic.missile))
        : undefined;
}

export const isPrayerKind = (kind: SpellMagicKind | undefined): boolean =>
    kind !== undefined && PRAYER_KINDS.has(kind);

export function canonOvercastDamage(
    prayer: boolean,
    magic: CastTestCtx['magic'],
    sl: number,
    overcastSteps: number
): number {
    if (prayer) return magic.slBonus ? Math.max(sl, 0) : 0;

    if (magic.slBonus && magic.overcast !== 'dice') return 0;

    return overcastSteps;
}
