import { castChoice } from './choice';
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

type SpellRef = { id: string; level: number };

/** The hero's mark of a campaign payment; creatures never carry one */
export const layerOf = (caster: BattleParticipant): CastLayer | undefined =>
    caster.basicInfo.sourceType === ParticipantSourceType.UNIT
        ? undefined
        : caster.spellcasting?.layer;

/** Health offered beside the main payment: the player picks it, nothing picks it for them */
export const isFallbackHealth = (
    caster: BattleParticipant,
    key: string
): boolean => key.startsWith('hp:') && layerOf(caster)?.pay !== 'health';

export const payOptions = (
    rules: PayRules,
    caster: BattleParticipant,
    spell: SpellRef
): CastOption[] =>
    castResourceOf(rules, caster)?.options?.(
        caster,
        castChoice(rules, spell)
    ) ?? [];

/** Something the caster has can pay for the spell */
export function canAfford(
    rules: PayRules,
    caster: BattleParticipant,
    spell: SpellRef
): boolean {
    const resource = castResourceOf(rules, caster);

    if (!resource || !spellNeedsSlot(spell.level)) return true;

    return layerOf(caster)
        ? payOptions(rules, caster, spell).length > 0
        : resource.canCast(caster, castChoice(rules, spell)).ok;
}
