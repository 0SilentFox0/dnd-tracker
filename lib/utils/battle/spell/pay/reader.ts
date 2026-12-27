import { castChoice } from './choice';
import { castResourceOf } from './resource';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { spellNeedsSlot } from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type {
    CastOption,
    CastResourceGate,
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

/** The reason of a refused gate, as a battle error takes it */
export function castRefusal(
    rules: PayRules,
    gate: Extract<CastResourceGate, { ok: false }>
): string | { message: string; params: Record<string, unknown> } {
    const { shortage, error } = gate;

    if (!shortage) return error;

    // the text has no unit for a scale, and its name may be hidden from players
    if (shortage.unit === 'scale')
        return API_ERRORS.BATTLE_NO_FREE_SLOT_TO_CAST;

    const { unit, need, have } = shortage;

    const named = unit === 'mana' ? rules.magicLayers?.mana.name : undefined;

    return {
        message: error,
        params: {
            unit: named || textRef(`errors.castUnit.${unit}`),
            need,
            have,
        },
    };
}
