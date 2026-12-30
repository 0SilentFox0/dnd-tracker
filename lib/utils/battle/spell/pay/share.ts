import type { PricedSpell } from './choice';
import { ownPayOf } from './own-pay';
import { isFree, priceOf } from './price';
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

const canHalve = (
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

/** `half` stays only where the price can be halved */
export const halvable = (
    share: CastShare,
    caster: BattleParticipant,
    slotKey: string | undefined,
    spell: PricedSpell,
    rules: Pick<Ruleset, 'system'>
): CastShare =>
    share === 'half' && (ownPayOf(rules, spell) || !canHalve(caster, slotKey))
        ? 'full'
        : share;

/** The share of the price a failed test of the base takes */
export const testFailShare = (
    caster: BattleParticipant,
    slotKey: string | undefined,
    spell: PricedSpell,
    rules: Pick<Ruleset, 'system'>
): CastShare =>
    halvable(
        caster.spellcasting.layer?.testFail ?? 'full',
        caster,
        slotKey,
        spell,
        rules
    );

/** Takes `share` of the price of the cast; the caster is expected to afford the full one */
export function spendShare(
    rules: Pick<Ruleset, 'system' | 'magicLayers'>,
    caster: BattleParticipant,
    spell: PricedSpell,
    choice: CastResourceChoice,
    share: CastShare = 'full'
): BattleParticipant {
    const { layer } = caster.spellcasting;

    if (share === 'none') return caster;

    if (share === 'full' || !layer || ownPayOf(rules, spell))
        return (
            castResourceOf(rules, caster, spell)?.spend(caster, choice) ??
            caster
        );

    const cheap = {
        ...caster,
        spellcasting: { ...caster.spellcasting, layer: halfLayer(layer) },
    };

    const after =
        castResourceOf(rules, cheap, spell)?.spend(cheap, choice) ?? cheap;

    return { ...after, spellcasting: { ...after.spellcasting, layer } };
}

/** What a failed test of the base would take; null where nothing is at stake */
export function testFailPrice(
    layer: CastLayer,
    choice: CastResourceChoice
): { pay: number; health: number } | null {
    const share = layer.testFail ?? 'full';

    if (!layer.weight || share === 'none' || isFree(layer, choice)) return null;

    return priceOf(
        share === 'half' ? halfLayer(layer) : layer,
        choice,
        choice.level
    );
}
