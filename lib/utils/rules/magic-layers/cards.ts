import type { MagicLayersRules, MagicPayment } from './schema';

import { buildMockMage } from '@/lib/utils/battle/preview/mock-participants';
import { weighingOf, withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { castChoice, priceOf } from '@/lib/utils/battle/spell/pay/choice';
import { castResourceOf, manaLeft } from '@/lib/utils/battle/spell/pay/resource';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

export const PAY_CARDS: readonly MagicPayment[] = [
    'system',
    'mana',
    'copies',
    'charges',
    'health',
    'scale',
    'none',
];

/** A base that prices spells by their weight has no slots, copies or charges to offer */
export const payCardsOf = (weighed: boolean): readonly MagicPayment[] =>
    weighed ? ['system', 'mana'] : PAY_CARDS;

const EXAMPLE_WEIGHTS = [4, 6, 12];

const TYPICAL_WEIGHT = 6;

/** What spells of a few weights cost by the draft's rate */
export function weightExamples({ magicLayers }: Ruleset) {
    const layer: CastLayer = {
        pay: 'mana',
        prices: [],
        healthPrices: [],
        shortfall: magicLayers.shortfall,
        top: 0,
        raise: false,
        weight: magicLayers.weight,
    };

    return EXAMPLE_WEIGHTS.map((weight) => ({
        weight,
        price: priceOf(layer, { level: 1, weight }, 1).pay,
    }));
}

/** Fields of the chosen payment; the hidden ones keep their stored values */
export function layerFields({ payment, shortfall }: MagicLayersRules) {
    const shortfallOffered = payment !== 'health' && payment !== 'none';

    return {
        shortfall: shortfallOffered,
        prices: payment === 'mana' || payment === 'scale',
        healthPrices:
            payment === 'health' ||
            (shortfallOffered && shortfall === 'health'),
        mana: payment === 'mana',
        scale: payment === 'scale',
        charges: payment === 'charges',
        recovery:
            payment === 'mana' || payment === 'copies' ? payment : undefined,
    };
}

export interface PreviewLine {
    key: string;
    values: Record<string, string | number>;
}

const EXAMPLE_SPELL = 'preview-spell';

/** A level 5 caster for a campaign that has no hero with spell slots */
export function fictionalHero(name: string): BattleParticipant {
    const mage = buildMockMage();

    return {
        ...mage,
        basicInfo: { ...mage.basicInfo, id: 'preview-hero', name },
        abilities: {
            ...mage.abilities,
            strength: 10,
            dexterity: 14,
            constitution: 14,
            intelligence: 16,
            wisdom: 12,
            charisma: 10,
            modifiers: {
                strength: 0,
                dexterity: 2,
                constitution: 2,
                intelligence: 3,
                wisdom: 1,
                charisma: 0,
            },
        },
        combatStats: { ...mage.combatStats, maxHp: 32, currentHp: 32 },
        spellcasting: {
            spellcastingAbility: 'intelligence',
            spellAttackBonus: 6,
            spellSlots: {
                '1': { max: 4, current: 4 },
                '2': { max: 3, current: 3 },
                '3': { max: 2, current: 2 },
            },
            knownSpells: [],
        },
    };
}

export interface LayerExample {
    spellLevel: number;
    summary: PreviewLine;
    /** The line of a cast made by the engine; absent when nothing is paid or it cannot be. The battle log itself is not loaded on the rules route */
    cast?: PreviewLine;
}

/** The example cast: the level it takes and the caster before and after the engine paid */
function exampleCast(rules: Ruleset, hero: BattleParticipant) {
    const slots = Object.entries(hero.spellcasting.spellSlots).map(
        ([key, s]) => ({ level: s.level ?? Number(key), max: s.max })
    );

    const top = Math.max(0, ...slots.map((s) => s.level));

    const spellLevel = Math.min(3, top) || 3;

    const places = slots
        .filter((s) => s.level === spellLevel)
        .reduce((sum, s) => sum + s.max, 0);

    const weighed = !!weighingOf(rules);

    // a base with weights reads the price from the spell itself
    const casting = weighed
        ? {
              magic: {
                  cn: TYPICAL_WEIGHT,
                  kind: 'arcane' as const,
                  overcast: null,
              },
          }
        : undefined;

    const { slotSpells } = hero.spellcasting;

    const caster = withMagicLayer(
        {
            ...hero,
            spellcasting: {
                ...hero.spellcasting,
                knownSpells: [
                    ...hero.spellcasting.knownSpells,
                    EXAMPLE_SPELL,
                ],
                ...(slotSpells && {
                    slotSpells: [...slotSpells, EXAMPLE_SPELL],
                }),
            },
        },
        {
            rules,
            stored: {
                copies: { [`${spellLevel}:${EXAMPLE_SPELL}`]: places },
            },
            levels: { [EXAMPLE_SPELL]: spellLevel },
            weights: { [EXAMPLE_SPELL]: TYPICAL_WEIGHT },
        }
    );

    const resource = castResourceOf(rules, caster);

    const choice = castChoice(rules, {
        id: EXAMPLE_SPELL,
        level: spellLevel,
        casting,
    });

    const after =
        resource?.canCast(caster, choice).ok === true
            ? resource.spend(caster, choice)
            : undefined;

    const { layer } = caster.spellcasting;

    const weighedPrice =
        weighed && layer ? priceOf(layer, choice, spellLevel).pay : undefined;

    return { slots, spellLevel, places, caster, after, weighedPrice };
}

/** What the draft rules give the hero and what one cast takes */
export function layerExample(
    rules: Ruleset,
    hero: BattleParticipant,
    poolName: string
): LayerExample {
    const layers = rules.magicLayers;

    const { slots, spellLevel, places, caster, after, weighedPrice } =
        exampleCast(rules, hero);

    const name = hero.basicInfo.name;

    const level = hero.abilities.level;

    const line = (
        key: string,
        values: PreviewLine['values'],
        cast?: PreviewLine
    ): LayerExample => ({
        spellLevel,
        summary: { key: `rulesBuilder.magic.preview.${key}`, values },
        ...(cast && { cast }),
    });

    const logged = (key: string, values: PreviewLine['values']) =>
        after && {
            key: `rulesBuilder.magic.preview.log.${key}`,
            values: { name, ...values },
        };

    switch (layers.payment) {
        case 'mana': {
            const max = manaLeft(caster)?.max ?? 0;

            const price = weighedPrice ?? layers.prices[spellLevel - 1];

            const values = {
                name,
                level,
                max,
                pool: poolName,
                price,
                count: price > 0 ? Math.floor(max / price) : 0,
            };

            const paid = logged('paidMana', {
                cost: price,
                pool: poolName,
                current: (after && manaLeft(after)?.current) ?? 0,
                max,
            });

            if (weighedPrice === undefined)
                return line('mana', { ...values, spellLevel }, paid);

            return {
                spellLevel,
                summary: {
                    key: 'rulesWeight.preview.mana',
                    values: { ...values, amount: TYPICAL_WEIGHT },
                },
                ...(paid && { cast: paid }),
            };
        }

        case 'copies':
            return line(
                'copies',
                {
                    name,
                    level,
                    count: slots.reduce((sum, s) => sum + s.max, 0),
                },
                logged('paidCopy', {
                    level: spellLevel,
                    left: places - 1,
                })
            );

        case 'charges': {
            const uses = layers.charges.uses[spellLevel - 1];

            return line(
                'charges',
                { name, level, spellLevel, count: uses },
                logged('paidCharge', { left: uses - 1, uses })
            );
        }

        case 'health': {
            const price = layers.healthPrices[spellLevel - 1];

            return line(
                'health',
                { name, hp: hero.combatStats.maxHp, spellLevel, price },
                logged('paidHealth', { cost: price })
            );
        }

        case 'scale':
            return line('scale', {
                name,
                spellLevel,
                price: layers.prices[spellLevel - 1],
                pool: poolName,
            });

        case 'none':
            return line('free', {});

        case 'system':
            return line('system', {});
    }
}
