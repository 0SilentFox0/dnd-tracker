import { DEFAULT_PRICES } from './defaults';
import type { MagicLayersRules, MagicPayment } from './schema';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { castResourceOf, manaLeft } from '@/lib/utils/battle/spell/pay/resource';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

/** Payment by a scale has no card until a scale can pay */
export const PAY_CARDS: readonly MagicPayment[] = [
    'system',
    'mana',
    'copies',
    'charges',
    'health',
    'none',
];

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
    const modifiers = {
        strength: 0,
        dexterity: 2,
        constitution: 2,
        intelligence: 3,
        wisdom: 1,
        charisma: 0,
    };

    return {
        basicInfo: {
            id: 'preview-hero',
            name,
            sourceType: ParticipantSourceType.CHARACTER,
            side: ParticipantSide.ALLY,
        },
        abilities: {
            level: 5,
            proficiencyBonus: 3,
            strength: 10,
            dexterity: 14,
            constitution: 14,
            intelligence: 16,
            wisdom: 12,
            charisma: 10,
            modifiers,
        },
        combatStats: {
            maxHp: 32,
            currentHp: 32,
            tempHp: 0,
            status: 'active',
        },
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
        battleData: {},
    } as unknown as BattleParticipant;
}

export interface LayerExample {
    spellLevel: number;
    summary: PreviewLine;
    /** The line of a cast made by the engine; absent when nothing is paid or it cannot be. The battle log itself is not loaded on the rules route */
    cast?: PreviewLine;
}

/** What the draft rules give the hero and what one cast takes */
export function layerExample(
    rules: Ruleset,
    hero: BattleParticipant,
    poolName: string
): LayerExample {
    const layers = rules.magicLayers;

    const slots = Object.entries(hero.spellcasting.spellSlots).map(
        ([key, s]) => ({ level: s.level ?? Number(key), max: s.max })
    );

    const top = Math.max(0, ...slots.map((s) => s.level));

    const spellLevel = Math.min(3, top) || 3;

    const places = slots
        .filter((s) => s.level === spellLevel)
        .reduce((sum, s) => sum + s.max, 0);

    const name = hero.basicInfo.name;

    const level = hero.abilities.level;

    const caster = withMagicLayer(
        {
            ...hero,
            spellcasting: {
                ...hero.spellcasting,
                knownSpells: [
                    ...hero.spellcasting.knownSpells,
                    EXAMPLE_SPELL,
                ],
            },
        },
        {
            rules,
            stored: {
                copies: { [`${spellLevel}:${EXAMPLE_SPELL}`]: places },
            },
            levels: { [EXAMPLE_SPELL]: spellLevel },
        }
    );

    const resource = castResourceOf(rules, caster);

    const choice = castChoice(rules, { id: EXAMPLE_SPELL, level: spellLevel });

    const after =
        resource?.canCast(caster, choice).ok === true
            ? resource.spend(caster, choice)
            : undefined;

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

            const price = (layers.prices ?? DEFAULT_PRICES)[spellLevel - 1];

            return line(
                'mana',
                {
                    name,
                    level,
                    max,
                    pool: poolName,
                    spellLevel,
                    price,
                    count: price > 0 ? Math.floor(max / price) : 0,
                },
                logged('paidMana', {
                    cost: price,
                    pool: poolName,
                    current: (after && manaLeft(after)?.current) ?? 0,
                    max,
                })
            );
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

        case 'scale': {
            const scale = rules.scales.list.find(
                (s) => s.id === layers.scale?.id
            );

            return line('scale', {
                name,
                spellLevel,
                price: layers.prices[spellLevel - 1],
                pool: scale?.name ?? layers.scale?.id ?? '',
            });
        }

        case 'none':
            return line('free', {});

        case 'system':
            return line('system', {});
    }
}
