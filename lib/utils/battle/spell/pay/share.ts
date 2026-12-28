import { castResourceOf } from './resource';

import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastResourceChoice } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

/** How much of the price a cast pays: a failed roll of the campaign may cost less */
export type CastShare = 'full' | 'half' | 'none';

const halved = (values: number[]) => values.map((v) => Math.ceil(v / 2));

// `prices` is mana and scale, `healthPrices` is HP; slots, copies and charges cannot be halved
const halfLayer = (layer: CastLayer): CastLayer => ({
    ...layer,
    prices: halved(layer.prices),
    healthPrices: halved(layer.healthPrices),
    ...(layer.weight && {
        weight: {
            perUnit: layer.weight.perUnit / 2,
            healthPerUnit: layer.weight.healthPerUnit / 2,
        },
    }),
});

export const canHalve = (
    caster: BattleParticipant,
    slotKey: string | undefined
): boolean => {
    const pay = caster.spellcasting.layer?.pay;

    return (
        pay === 'mana' ||
        pay === 'scale' ||
        pay === 'health' ||
        !!slotKey?.startsWith('hp:')
    );
};

/** Takes `share` of the price of the cast; the caster is expected to afford the full one */
export function spendShare(
    rules: Pick<Ruleset, 'system' | 'magicLayers'>,
    caster: BattleParticipant,
    choice: CastResourceChoice,
    share: CastShare = 'full'
): BattleParticipant {
    const { layer } = caster.spellcasting;

    if (share === 'none') return caster;

    if (share === 'full' || !layer)
        return castResourceOf(rules, caster)?.spend(caster, choice) ?? caster;

    const cheap = {
        ...caster,
        spellcasting: { ...caster.spellcasting, layer: halfLayer(layer) },
    };

    const after = castResourceOf(rules, cheap)?.spend(cheap, choice) ?? cheap;

    return { ...after, spellcasting: { ...after.spellcasting, layer } };
}
