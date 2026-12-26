import type {
    CastTargeting,
    Ruleset,
    SpellMagic,
    SpellMagicKind,
} from '@/lib/utils/battle/kit';
import type {
    CastExtension,
    CastTestCtx,
} from '@/lib/utils/rules/systems/types';
import {
    editionOf,
    FORTUNE_INPUT,
    participantChars,
    selfTestMod,
    skillTarget,
    value,
} from '@/systems/wfrp/rules/public';
import {
    CAST_SKILL,
    NO_OVERCAST_KINDS,
    PRAY_SKILL,
    PRAYER_KINDS,
} from '@/systems/wfrpmagic/rules/constants';
import {
    allowedOvercast,
    overcastExtension,
} from '@/systems/wfrpmagic/rules/overcast/overcast';
import { prayerDeclared } from '@/systems/wfrpmagic/rules/overcast/prayer-overcast';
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

/** Casting number the test is rolled against */
export function castCnOf(
    magic: Pick<SpellMagic, 'kind' | 'cn'>,
    rules?: Ruleset
): number {
    if (magic.kind === 'blessing') return 0;

    const canon = editionOf(rules).magicModel === 'canon5e';

    return canon && (magic.kind === 'petty' || isPrayerKind(magic.kind))
        ? 0
        : magic.cn;
}

/** Casting number of a spell; a prayer has none, as it is not a spell */
export const spellCnOf = (
    magic: SpellMagic | undefined,
    rules?: Ruleset
): number | undefined =>
    magic && !isPrayerKind(magic.kind) ? castCnOf(magic, rules) : undefined;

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
