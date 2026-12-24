import { wfrpTargetable } from '../combat/targetable';
import { editionOf } from '../edition';
import { wfrpResistTest } from '../percentile/resist-test';
import { ACTION_SLOT } from '../slots';
import { wfrpState } from '../state';
import { targetHasTag } from '../traits/creature';
import type { CanonSize } from '../traits/read';
import { canonSizeOfParticipant } from '../traits/size';
import { armourSl } from './armour';
import { wfrpLoreAttribute } from './attribute';
import { channelBadge } from './badge';
import {
    castTargetOf,
    isPrayerKind,
    prayTargetOf,
    wfrpCastTest,
    wfrpDeclaredExtension,
} from './cast-test';
import { channelTargetOf, wfrpChannel } from './channel';
import { wfrpCastReaction } from './dispel-reaction';
import { wfrpMiscast } from './miscast';
import { wfrpSoakSpellDamage, wfrpSpellPower } from './spell-damage';

import type { CreatureSize } from '@/lib/constants/monster';
import { textRef } from '@/lib/utils/battle/kit';
import { noMagic } from '@/lib/utils/battle/spell/none';
import { upcastSteps } from '@/lib/utils/battle/spell/upcast';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    RuleSystemMagic,
    RuleSystemTestedMagic,
} from '@/lib/utils/rules/systems/types';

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
    castPreview: (caster, kind, rules) => {
        const prayer = isPrayerKind(kind);

        const edition = editionOf(rules);

        return {
            target: prayer
                ? prayTargetOf(caster, rules)
                : castTargetOf(caster, rules),
            channelTarget: channelTargetOf(caster, rules),
            channelled: prayer ? 0 : (wfrpState(caster).channelledSl ?? 0),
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

const WFRP_TO_5E: Record<CanonSize, CreatureSize> = {
    small: 'small',
    average: 'medium',
    large: 'large',
    enormous: 'huge',
    monstrous: 'gargantuan',
};

export const WFRP_MAGIC: RuleSystemMagic = {
    ...noMagic,
    upcast: { steps: upcastSteps },
    tested: WFRP_TESTED_MAGIC,
    spellPower: wfrpSpellPower,
    soakSpellDamage: wfrpSoakSpellDamage,
    targetHasTag,
    targetable: wfrpTargetable,
    targetSize: (target) => WFRP_TO_5E[canonSizeOfParticipant(target)],
};
