import { castChoice, type PricedSpell } from './choice';
import { ownPayOf } from './own-pay';
import { isFree } from './price';
import { castResourceOf } from './resource';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { spellNeedsSlot } from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type {
    CastOption,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

type PayRules = Pick<Ruleset, 'system'> &
    Partial<Pick<Ruleset, 'magicLayers'>>;

/** The hero's mark of a campaign payment; creatures never carry one */
export const layerOf = (caster: BattleParticipant): CastLayer | undefined =>
    caster.basicInfo.sourceType === ParticipantSourceType.UNIT
        ? undefined
        : caster.spellcasting?.layer;

/** The campaign payment of this spell; none for one the base pays for itself */
export const layerFor = (
    rules: PayRules,
    caster: BattleParticipant,
    spell: PricedSpell
): CastLayer | undefined =>
    ownPayOf(rules, spell) ? undefined : layerOf(caster);

/** Health offered beside the main payment: the player picks it, nothing picks it for them */
export const isFallbackHealth = (
    caster: BattleParticipant,
    key: string
): boolean => key.startsWith('hp:') && layerOf(caster)?.pay !== 'health';

export const payOptions = (
    rules: PayRules,
    caster: BattleParticipant,
    spell: PricedSpell
): CastOption[] =>
    castResourceOf(rules, caster, spell)?.options?.(
        caster,
        castChoice(rules, spell)
    ) ?? [];

/** Something the caster has can pay for the spell */
export function canAfford(
    rules: PayRules,
    caster: BattleParticipant,
    spell: PricedSpell
): boolean {
    const resource = castResourceOf(rules, caster, spell);

    if (!resource) return true;

    const layer = layerFor(rules, caster, spell);

    const choice = castChoice(rules, spell);

    if (!layer)
        return (
            !spellNeedsSlot(spell.level) ||
            resource.canCast(caster, choice).ok
        );

    return isFree(layer, choice) || payOptions(rules, caster, spell).length > 0;
}
