import { priceOf } from './price';
import { reserveResource, type ReserveSpec } from './reserve';

import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    scaleStateOf,
    withScale,
} from '@/lib/utils/abilities/engine/core/scales/state';
import { payingScale } from '@/lib/utils/rules/magic-layers/paying-scale';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleSystemMagicResource } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

type ScaleRules = Partial<Pick<Ruleset, 'scales' | 'magicLayers'>>;

const base = (layer: CastLayer) =>
    ({ layer, prefix: 'pay', unit: 'scale' }) as const;

const levelOnly = (level: number) =>
    textRef('battleWizards.spell.pay.veiled', { level });

/** A player's copy of a hero paying with the DM's scale: no number to count with, the server decides */
const blind = (layer: CastLayer): ReserveSpec => ({
    ...base(layer),
    quote: () => ({ need: 0, have: 1, payable: true }),
    take: (caster) => caster,
    label: levelOnly,
    paid: () => null,
    remaining: () => 0,
    hasAvailable: () => true,
});

/** Reads and writes the number itself: the "not below" and "ignore" flags are not about a payment */
function counted(layer: CastLayer, rules: ScaleRules): ReserveSpec {
    const paying = payingScale(rules);

    const stateOf = (p: BattleParticipant) =>
        paying && scaleStateOf(p, paying.scale.id);

    const sign = paying?.change === 'gain' ? 1 : -1;

    const room = (p: BattleParticipant) => {
        const state = stateOf(p);

        if (!state) return 0;

        return sign > 0 ? state.max - state.value : state.value - state.min;
    };

    const cheapest = Math.min(
        ...layer.prices.slice(0, Math.max(1, layer.top))
    );

    return {
        ...base(layer),
        quote: (caster, choice, level) => {
            const need = priceOf(layer, choice, level).pay;

            const have = room(caster);

            return { need, have, payable: !!stateOf(caster) && have >= need };
        },
        take: (caster, choice, level) => {
            const state = stateOf(caster);

            return paying && state
                ? withScale(
                      caster,
                      paying.scale.id,
                      state.value + sign * priceOf(layer, choice, level).pay
                  )
                : caster;
        },
        label: (level, { need }) =>
            paying && need > 0
                ? textRef('battleWizards.spell.pay.scale', {
                      level,
                      name: scaleLabel(paying.scale),
                      change: paying.change,
                      cost: need,
                  })
                : levelOnly(level),
        paid: (before, after) => {
            const spent = room(before) - room(after);

            if (spent <= 0) return null;

            return layer.weight
                ? 'unknown'
                : layer.prices.indexOf(spent) + 1 || 'unknown';
        },
        // a scale is not burnt a second time by suppression: the spell weakens instead
        remaining: () => 0,
        hasAvailable: (caster) =>
            !!stateOf(caster) && (!!layer.weight || room(caster) >= cheapest),
    };
}

export const scaleResource = (
    layer: CastLayer,
    rules: ScaleRules
): RuleSystemMagicResource =>
    reserveResource(layer.veiled ? blind(layer) : counted(layer, rules));
