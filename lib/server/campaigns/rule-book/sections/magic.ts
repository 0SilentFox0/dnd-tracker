import {
    type BookSection,
    type BookSectionContext,
    sectionOf,
} from './types';

import { formatText, textRef } from '@/lib/i18n/translate/text-ref';
import {
    isPlain,
    secretCard,
} from '@/lib/server/campaigns/rule-cards';
import { describeEffects } from '@/lib/server/campaigns/rule-text';
import { signed } from '@/lib/utils/common/format/format';
import { layerFields } from '@/lib/utils/rules/magic-layers/cards';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import { restKindsOf } from '@/lib/utils/rules/rest-kinds';
import { scaleLabel } from '@/lib/utils/rules/scales/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RuleSystemSpellWeight } from '@/lib/utils/rules/systems/types';
import type { RuleCard } from '@/types/rule-book';

const byLevel = ({ t }: BookSectionContext, values: readonly number[]) =>
    values
        .map((value, i) => t('ruleBook.magic.level', { level: i + 1, value }))
        .join('; ');

function scaleLine({ t, rules }: BookSectionContext): string[] {
    const { scale } = rules.magicLayers;

    const paying = rules.scales.list.find((s) => s.id === scale?.id);

    if (!scale || !paying) return [];

    const key = scale.change === 'gain' ? 'scaleGain' : 'scaleSpend';

    return [
        t(`ruleBook.magic.${key}`, {
            name: formatText(t, scaleLabel(paying)),
        }),
    ];
}

/** A base that prices by weight has no level tables, short rest or roll to tell of */
function weightLines(
    { t, rules }: BookSectionContext,
    weighing: RuleSystemSpellWeight
) {
    const { weight, shortfall, recovery } = layersInForce(rules);

    const unit = formatText(t, textRef(weighing.label));

    return {
        steps: [
            t('ruleBook.magic.weight.rate', {
                weight: unit,
                amount: weight.perUnit,
            }),
            ...(shortfall === 'health'
                ? [
                      t('ruleBook.magic.shortfall'),
                      t('ruleBook.magic.weight.healthRate', {
                          weight: unit,
                          amount: weight.healthPerUnit,
                      }),
                  ]
                : []),
            ...(restKindsOf(rules).kinds.length
                ? [t('ruleBook.magic.weight.rest')]
                : []),
            ...(recovery.perRound > 0
                ? [
                      t('ruleBook.magic.perRound', {
                          amount: recovery.perRound,
                      }),
                  ]
                : []),
            t(`ruleBook.magic.start.${recovery.start}`),
        ],
        results: [
            {
                label: t('ruleBook.magic.weight.testFailLabel'),
                text: t(`ruleBook.magic.weight.testFail.${weight.testFail}`),
            },
        ],
    };
}

function reserveLines(ctx: BookSectionContext): string[] {
    const { t, rules, veiledMagic } = ctx;

    const { mana } = rules.magicLayers;

    // a base with weights has no slot table: the default is a formula too
    const max =
        mana.max === 'slots' && !ruleSystemOf(rules).magic.spellWeight
            ? 'slots'
            : 'formula';

    return [
        ...(mana.name
            ? [t('ruleBook.magic.reserve', { name: mana.name })]
            : []),
        t(`ruleBook.magic.max.${veiledMagic.max ? 'secret' : max}`),
    ];
}

function priceTables(ctx: BookSectionContext): string[] {
    const { t, rules } = ctx;

    const { prices, healthPrices, charges } = byRank(rules, rules.magicLayers);

    const shown = layerFields(layersInForce(rules));

    return [
        ...(shown.prices
            ? [t('ruleBook.magic.prices', { list: byLevel(ctx, prices) })]
            : []),
        ...(shown.healthPrices
            ? [
                  t('ruleBook.magic.healthPrices', {
                      list: byLevel(ctx, healthPrices),
                  }),
              ]
            : []),
        ...(shown.charges
            ? [
                  t(`ruleBook.magic.charges.${charges.per}`, {
                      list: byLevel(ctx, charges.uses),
                  }),
              ]
            : []),
    ];
}

function recoveryLines({ t, rules }: BookSectionContext): string[] {
    const { recovery: kind } = layerFields(layersInForce(rules));

    if (!kind) return [];

    const { short, perRound, start } = rules.magicLayers.recovery;

    const shortLine =
        typeof short === 'number'
            ? t('ruleBook.magic.short.number', { amount: short })
            : t(`ruleBook.magic.short.${short}`);

    return [
        shortLine,
        t('ruleBook.magic.fullRest'),
        ...(kind === 'mana'
            ? [
                  ...(perRound > 0
                      ? [t('ruleBook.magic.perRound', { amount: perRound })]
                      : []),
                  t(`ruleBook.magic.start.${start}`),
              ]
            : []),
    ];
}

function paymentCard(ctx: BookSectionContext): RuleCard {
    const { t, rules, veiledMagic } = ctx;

    const { payment, shortfall } = layersInForce(rules);

    const title = t('ruleBook.magic.title');

    // the name, the numbers and the price of a DM-only scale are all the DM's
    if (veiledMagic.scale) return secretCard(t, title);

    const gist = t(`ruleBook.magic.pay.${payment}`);

    const weighing = ruleSystemOf(rules).magic.spellWeight;

    if (weighing && payment === 'mana') {
        const { steps, results } = weightLines(ctx, weighing);

        return {
            title,
            gist,
            steps: [...reserveLines(ctx), ...steps],
            results,
        };
    }

    const tables = priceTables(ctx);

    const steps = [
        ...(payment === 'scale' ? scaleLine(ctx) : []),
        ...(payment === 'mana' ? reserveLines(ctx) : []),
        ...(tables.length ? [t('ruleBook.magic.byLevel')] : []),
        ...(layerFields(layersInForce(rules)).shortfall &&
        shortfall === 'health'
            ? [t('ruleBook.magic.shortfall')]
            : []),
        ...recoveryLines(ctx),
    ];

    return {
        title,
        gist,
        ...(steps.length > 0 && { steps }),
        ...(tables.length > 0 && { exact: tables }),
    };
}

function rollCards({ t, rules, veiledMagic }: BookSectionContext): RuleCard[] {
    const { roll } = rules.magicLayers;

    if (!roll) return [];

    const { bonus, onFail } = roll;

    const bonusLine = () => {
        if (veiledMagic.bonus) return t('ruleBook.magic.roll.bonus.secret');

        if (typeof bonus === 'number')
            return t('ruleBook.magic.roll.bonus.number', {
                value: signed(bonus),
            });

        return t(
            `ruleBook.magic.roll.bonus.${bonus === 'spellAttack' ? bonus : 'formula'}`
        );
    };

    const effects = describeEffects(t, onFail.effects, rules);

    const plain = !effects || isPlain(effects);

    const failText = [
        t(`ruleBook.magic.roll.fail.${onFail.cost}`),
        ...(effects
            ? [
                  t('ruleBook.magic.roll.effects', {
                      effects: plain
                          ? effects
                          : t('ruleBook.plain.specialShort'),
                  }),
              ]
            : []),
    ].join(' ');

    return [
        {
            title: t('ruleBook.magic.roll.title'),
            gist: t('ruleBook.magic.roll.from', { level: roll.fromLevel }),
            steps: [
                t('ruleBook.magic.roll.target', {
                    atLeast: roll.atLeast,
                    perLevel: roll.perLevel,
                }),
                bonusLine(),
                `${t(`ruleBook.rolls.${roll.rolls}`)}.`,
            ],
            results: [
                { label: t('ruleBook.magic.roll.failLabel'), text: failText },
            ],
            ...(!plain && { exact: [effects] }),
        },
    ];
}

export const magicSection: BookSection = (ctx) => {
    const { payment } = layersInForce(ctx.rules);

    // a base with a test of its own never asks for the campaign's roll
    const rolls = ruleSystemOf(ctx.rules).magic.tested ? [] : rollCards(ctx);

    // as the system casts: nothing to tell
    if (payment === 'system' && rolls.length === 0) return null;

    return sectionOf(ctx.t, 'magic', [paymentCard(ctx), ...rolls]);
};
