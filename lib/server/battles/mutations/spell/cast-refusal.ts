import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastResourceGate } from '@/lib/utils/rules/systems/types';

/** The reason of a refused gate, as a battle error takes it */
export function castRefusal(
    rules: Partial<Pick<Ruleset, 'magicLayers'>>,
    gate: Extract<CastResourceGate, { ok: false }>
): string | { message: string; params: Record<string, unknown> } {
    const { shortage, error } = gate;

    if (!shortage) return error;

    // no unit, number or name: the scale may be hidden from players
    if (shortage.unit === 'scale') return API_ERRORS.CAST_SCALE;

    const { unit, need, have } = shortage;

    const named = unit === 'mana' ? rules.magicLayers?.mana.name : undefined;

    return {
        message: error,
        params: {
            unit: named || textRef(`abilityText.derived.castUnit.${unit}`),
            need,
            have,
        },
    };
}
