import { beforeAll, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { LOCALES, NAMESPACES } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { runtimeTranslator } from '@/lib/i18n/translate/runtime-translator';
import type { Translator } from '@/lib/i18n/translate/translator';
import {
    conditionCard,
    isPlain,
    mechanicCard,
    scaleCard,
} from '@/lib/server/campaigns/rule-cards';
import { TriggerSchema } from '@/lib/utils/abilities/schema/triggers';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanics/mechanic-templates';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { READY_MECHANIC_IDS } from '@/lib/utils/rules/mechanics/ready/ids';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import {
    buildStarter,
    SCALE_STARTER_IDS,
} from '@/lib/utils/rules/scales/starters';
import type { Ruleset } from '@/lib/utils/rules/schema';
import en from '@/messages/en/ruleBook.json';
import uk from '@/messages/uk/ruleBook.json';
import type { RuleCard } from '@/types/rule-book';

const courage = READY_SCALES.courage.build(3);

const starters = SCALE_STARTER_IDS.map((id, i) => ({
    ...buildStarter(id, () => 'Text', new Set()),
    id: `qzx_${i}`,
}));

const base = {
    ...DEFAULT_RULES,
    scales: { list: [courage, ...starters] },
} as unknown as Ruleset;

const rules: Ruleset = {
    ...base,
    customMechanics: {
        list: READY_MECHANIC_IDS.map((id) => READY_MECHANICS[id].build(base)),
    },
};

/** A message key, a placeholder or a scale id */
const RAW = /abilityRegistry\.|ruleBook\.|summary\.|gameTerms\.|rules\.|qzx|undefined/;

const visible = ({
    exact: _exact,
    secret: _secret,
    formula: _formula,
    facts: _facts,
    ...card
}: RuleCard) =>
    Object.values(card).flatMap((value) =>
        Array.isArray(value)
            ? value.flatMap((v) =>
                  typeof v === 'string' ? [v] : [v.label, v.text]
              )
            : value === undefined
              ? []
              : [value]
    );

const clean = (card: RuleCard) => {
    expect(card.gist).not.toBe('');

    for (const text of visible(card)) {
        expect(text).not.toMatch(RAW);
        expect(isPlain(text), text).toBe(true);
    }
};

describe('isPlain', () => {
    it.each(['a ≥ 1', 'b ≤ 2', '{x}', 'f(x)', 'floor x', 'НЕ так', 'NOT it'])(
        'rejects %s',
        (text) => expect(isPlain(text)).toBe(false)
    );

    it('accepts a sentence', () =>
        expect(isPlain('Не можна відійти: −2')).toBe(true));
});

describe.each(LOCALES)('rule cards in %s', (locale) => {
    const book = locale === 'uk' ? uk : en;

    let t: Translator;

    beforeAll(async () => {
        t = runtimeTranslator({
            locale,
            messages: await loadMessages(locale, NAMESPACES),
        });
    });

    it.each(READY_MECHANIC_IDS)('writes the ready mechanic %s', (id) => {
        const card = mechanicCard(
            t,
            READY_MECHANICS[id].build(rules),
            rules
        );

        expect(card.example).toBe(book.ready[id].example);
        clean(card);
    });

    it.each(MECHANIC_TEMPLATES)('writes the template $id', (template) => {
        clean(mechanicCard(t, template.build('Name', rules), rules));
    });

    it('writes the ready scale and the starters', () => {
        for (const scale of [courage, ...starters])
            clean(scaleCard(t, scale, rules));

        expect(scaleCard(t, courage, rules).results).toHaveLength(2);
    });

    it('promises nothing of a switched off mechanic', () => {
        expect(scaleCard(t, courage, base).results).toBeUndefined();
    });

    it('writes a condition', () => {
        clean(
            conditionCard(
                t,
                {
                    key: 'custom:tired',
                    name: 'Tired',
                    description: '',
                    markers: ['no_reaction'],
                    abilityEffects: [
                        {
                            kind: 'modifyStat',
                            stat: 'attackBonus',
                            flat: -2,
                        },
                    ],
                },
                rules
            )
        );
    });

    it('drops the hand written text of a changed or renamed mechanic', () => {
        const panic = READY_MECHANICS.panic.build(rules);

        const changed = [
            { ...panic, appliesTo: 'heroes' as const },
            { ...panic, name: 'Dread' },
        ];

        for (const m of changed) {
            const card = mechanicCard(t, m, rules);

            expect(card.example).toBeUndefined();
            clean(card);
        }

        const renamed = {
            ...rules,
            scales: { list: [{ ...courage, name: 'Valor' }] },
        };

        expect(mechanicCard(t, panic, renamed).example).toBeUndefined();
    });

    it('keeps the formula of a standard rule for the DM', () => {
        for (const id of READY_MECHANIC_IDS) {
            const m = READY_MECHANICS[id].build(rules);

            const player = mechanicCard(t, m, rules);

            const dm = mechanicCard(t, m, rules, { dm: true });

            expect(player.formula).toBeUndefined();
            expect(dm.formula).toBe(true);
            expect(dm.exact?.length).toBeGreaterThan(0);

            for (const line of player.exact ?? [])
                expect(dm.exact).not.toContain(line);
        }

        expect(scaleCard(t, courage, rules).exact).toBeUndefined();
        expect(scaleCard(t, courage, rules, { dm: true }).formula).toBe(true);
    });

    it('tells a player the rolls of each morale level', () => {
        const chances = (id: 'courage' | 'panic') =>
            mechanicCard(t, READY_MECHANICS[id].build(rules), rules).exact;

        // three levels, and for courage a note about bonuses
        expect(chances('courage')).toHaveLength(4);
        expect(chances('panic')).toHaveLength(3);
        expect(chances('courage')?.[0]).toContain('10');
        expect(chances('panic')?.[2]).toContain('3');
    });

    it('takes the note of the DM as the gist', () => {
        for (const id of ['panic', 'opportunity'] as const) {
            const m = {
                ...READY_MECHANICS[id].build(rules),
                playerNote: 'Run away',
            };

            expect(mechanicCard(t, m, rules).gist).toBe('Run away');
        }

        const own = {
            ...MECHANIC_TEMPLATES[0].build('Own', rules),
            playerNote: 'Run away',
        };

        expect(mechanicCard(t, own, rules).gist).toBe('Run away');
    });

    it('has a sentence for every trigger event', () => {
        for (const option of TriggerSchema.options)
            expect(book.plain.when).toHaveProperty(
                option.shape.event.value
            );
    });
});
