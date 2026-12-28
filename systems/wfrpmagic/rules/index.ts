import { textRef, upcastSteps } from '@/lib/utils/battle/kit';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    RuleSystemMagic,
    RuleSystemTestedMagic,
} from '@/lib/utils/rules/systems/types';
import {
    ACTION_SLOT,
    editionOf,
    wfrpResistTest,
} from '@/systems/wfrp/rules/public';
import { armourSl } from '@/systems/wfrpmagic/rules/armour';
import { wfrpLoreAttribute } from '@/systems/wfrpmagic/rules/attribute/attribute';
import { channelBadge } from '@/systems/wfrpmagic/rules/badge';
import {
    castCnOf,
    castTargetOf,
    isPrayerKind,
    prayTargetOf,
    wfrpCastTest,
    wfrpDeclaredExtension,
} from '@/systems/wfrpmagic/rules/cast-test';
import {
    channelTargetOf,
    wfrpChannel,
} from '@/systems/wfrpmagic/rules/channel/channel';
import { wfrpCastReaction } from '@/systems/wfrpmagic/rules/dispel/reaction';
import { wfrpMiscast } from '@/systems/wfrpmagic/rules/miscast';
import {
    wfrpSoakSpellDamage,
    wfrpSpellPower,
} from '@/systems/wfrpmagic/rules/spell-damage';
import { WFRP_SPELL_WEIGHT } from '@/systems/wfrpmagic/rules/spell-weight';
import { magicState } from '@/systems/wfrpmagic/rules/state';

const withMiscast = (
    details: SystemSlot,
    miscast: 'minor' | null
): SystemSlot => {
    const slot = ACTION_SLOT.read(details);

    return slot?.cast
        ? ACTION_SLOT.write(
              { ...slot, cast: { ...slot.cast, miscast } },
              details
          )
        : details;
};

const lowered = (miscast: string, step: boolean): 'minor' | null =>
    step && miscast === 'major' ? 'minor' : null;

export const WFRP_TESTED_MAGIC: RuleSystemTestedMagic = {
    ingredients: 'avert',
    avert: (cast, who) => {
        if (!cast.miscast || cast.miscast === 'wrath') return cast;

        const step = ACTION_SLOT.read(cast.details)?.cast?.stepAvert === true;

        const next = lowered(cast.miscast, step);

        return {
            ...cast,
            miscast: next,
            details: withMiscast(cast.details, next),
            lines: [
                ...cast.lines,
                textRef(
                    next
                        ? 'wfrpMagic.log.ingredientLowers'
                        : 'wfrpMagic.log.ingredientAverts',
                    who
                ),
            ],
        };
    },
    castTest: wfrpCastTest,
    declaredExtension: wfrpDeclaredExtension,
    castPreview: (caster, magic, rules) => {
        const prayer = isPrayerKind(magic?.kind);

        const edition = editionOf(rules);

        return {
            ...(magic && { cn: castCnOf(magic, rules) }),
            target: prayer
                ? prayTargetOf(caster, rules)
                : castTargetOf(caster, rules),
            channelTarget: channelTargetOf(caster, rules),
            channelled: prayer ? 0 : (magicState(caster).channelledSl ?? 0),
            armourSl: prayer ? 0 : armourSl(caster, edition),
        };
    },
    channel: wfrpChannel,
    miscast: wfrpMiscast,
    attribute: wfrpLoreAttribute,
    badge: channelBadge,
    reaction: wfrpCastReaction,
    resistTest: wfrpResistTest,
};

/** What casting adds to the target rules of the base */
export const WFRP_MAGIC: Partial<RuleSystemMagic> = {
    upcast: { steps: upcastSteps },
    tested: WFRP_TESTED_MAGIC,
    spellPower: wfrpSpellPower,
    spellWeight: WFRP_SPELL_WEIGHT,
    soakSpellDamage: wfrpSoakSpellDamage,
};
