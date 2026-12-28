import { textRef } from '@/lib/i18n/translate/text-ref';
import { poolLeft } from '@/lib/utils/abilities/engine/core/run/usage';
import { spellAttackBonus } from '@/lib/utils/battle/spell/numbers/power';
import {
    castChoice,
    type PricedSpell,
} from '@/lib/utils/battle/spell/pay/choice';
import { copyKey, spellUseKey } from '@/lib/utils/battle/spell/pay/keys';
import { isFree, priceOf } from '@/lib/utils/battle/spell/pay/price';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { testFailPrice } from '@/lib/utils/battle/spell/pay/share';
import { payingScale } from '@/lib/utils/rules/magic-layers/paying-scale';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CastShortage } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine, TextRef } from '@/types/text';

type SpellRef = { id: string; level: number };

/** Uses left of one spell; only the payments by copies and charges count per spell */
function spellCount(
    rules: Ruleset,
    caster: BattleParticipant,
    spell: SpellRef
): { left: number; uses?: number } | null {
    const layer = layerOf(caster);

    if (!layer || spell.level <= 0) return null;

    if (layer.pay === 'copies') {
        const top = Math.max(layer.top, spell.level);

        let left = 0;

        for (let level = spell.level; level <= top; level += 1)
            left += poolLeft(caster, copyKey(level, spell.id)) ?? 0;

        return { left };
    }

    if (layer.pay !== 'charges') return null;

    const uses = rules.magicLayers.charges.uses[spell.level - 1] ?? 0;

    const key = spellUseKey(spell.id);

    return { left: poolLeft(caster, key) ?? uses, uses };
}

/** The counter shown on the spell itself */
export function spellCounter(
    rules: Ruleset,
    caster: BattleParticipant,
    spell: SpellRef
): LogLine | undefined {
    const count = spellCount(rules, caster, spell);

    if (!count) return undefined;

    return count.uses === undefined
        ? textRef('battleWizards.spell.pay.copiesLeft', { left: count.left })
        : textRef('battleWizards.spell.pay.chargesLeft', {
              left: count.left,
              uses: count.uses,
          });
}

/** What a marked hero pays for the spell, as a short tag of the book */
export function spellPriceTag(
    rules: Ruleset,
    caster: BattleParticipant,
    spell: PricedSpell
): LogLine | undefined {
    const layer = layerOf(caster);

    if (!layer) return undefined;

    const choice = castChoice(rules, spell);

    if (isFree(layer, choice)) return undefined;

    if (layer.weight && choice.weight === undefined) return undefined;

    const price = priceOf(layer, choice, spell.level);

    switch (layer.pay) {
        case 'mana':
            return textRef('battleWizards.spell.pay.price', {
                name:
                    rules.magicLayers.mana.name ||
                    textRef('abilityText.derived.defaultMana'),
                cost: price.pay,
            });
        case 'scale': {
            const paying = layer.veiled ? undefined : payingScale(rules);

            return (
                paying &&
                textRef('battleWizards.spell.pay.price', {
                    name: scaleLabel(paying.scale),
                    cost: `${paying.change === 'gain' ? '+' : '−'}${price.pay}`,
                })
            );
        }
        case 'health':
            return textRef('battleWizards.spell.pay.priceHealth', {
                cost: price.health,
            });
        default:
            return spellCounter(rules, caster, spell);
    }
}

/** What the test of the base takes when it fails */
export function testFailLine(
    rules: Ruleset,
    caster: BattleParticipant,
    spell: PricedSpell,
    slotKey: string | undefined
): LogLine | undefined {
    const layer = layerOf(caster);

    const price = layer && testFailPrice(layer, castChoice(rules, spell));

    if (!price) return undefined;

    const byHealth = layer.pay === 'health' || !!slotKey?.startsWith('hp:');

    const taken = byHealth
        ? textRef('battleWizards.spell.pay.priceHealth', {
              cost: price.health,
          })
        : textRef('battleWizards.spell.pay.price', {
              name:
                  rules.magicLayers.mana.name ||
                  textRef('abilityText.derived.defaultMana'),
              cost: price.pay,
          });

    return textRef('battleWizards.spell.pay.failCost', { price: taken });
}

/** Why a marked hero has nothing to pay the spell with */
export function payBlockReason(
    rules: Ruleset,
    caster: BattleParticipant,
    spell: PricedSpell
): LogLine | undefined {
    const layer = layerOf(caster);

    if (!layer) return undefined;

    const choice = castChoice(rules, spell);

    if (isFree(layer, choice)) return undefined;

    const resource = castResourceOf(rules, caster);

    if (!resource || resource.options?.(caster, choice)?.length)
        return undefined;

    const gate = resource.canCast(caster, choice);

    if (gate.ok || !gate.shortage) return undefined;

    return shortageLine(gate.shortage, rules);
}

/** Why the reserve is short; a player with a hidden scale is never refused, so naming it is safe */
export function shortageLine(
    { unit, need, have }: CastShortage,
    rules: Ruleset
): TextRef {
    switch (unit) {
        case 'copy':
            return textRef('battleWizards.spell.pay.noCopy');
        case 'charge':
            return textRef('battleWizards.spell.pay.noCharges');
        case 'scale': {
            const paying = payingScale(rules);

            return paying
                ? textRef('battleWizards.spell.pay.scaleLimit', {
                      name: scaleLabel(paying.scale),
                  })
                : textRef('battleWizards.spell.pay.noScale');
        }
        default:
            return textRef('battleWizards.spell.pay.notEnough', {
                need,
                have,
                unit:
                    (unit === 'mana' && rules.magicLayers.mana.name) ||
                    textRef(`abilityText.derived.castUnit.${unit}`),
            });
    }
}

/** The die field of the campaign's roll: the total to reach and the bonus, or that only the DM knows it */
export function layerRollHint(
    rules: Ruleset,
    caster: BattleParticipant,
    level: number
): { target: number; bonus?: number; hidden?: true } | null {
    const roll = rules.magicLayers?.roll;

    if (!roll) return null;

    const target = roll.atLeast + roll.perLevel * level;

    if (roll.bonusHidden) return { target, hidden: true };

    const bonus =
        typeof roll.bonus === 'number'
            ? roll.bonus
            : roll.bonus === 'spellAttack'
              ? spellAttackBonus(caster, rules)
              : undefined;

    return {
        target,
        ...(bonus !== undefined && { bonus }),
    };
}
