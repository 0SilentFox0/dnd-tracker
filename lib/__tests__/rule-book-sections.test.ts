import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import { LOCALES } from '@/lib/i18n/config';
import { buildRuleBook } from '@/lib/server/campaigns/rule-book';
import { CORE_BOOKS } from '@/lib/server/campaigns/rule-book/sections/core-books';
import { ELSEWHERE } from '@/lib/server/campaigns/rule-book/sections/settings';
import { isPlain } from '@/lib/server/campaigns/rule-cards';
import { sectionsOfSystem } from '@/lib/utils/rules/section-registry';
import { PRESETS } from '@/lib/utils/rules/systems/catalog';
import type { BookSectionId, RuleCard } from '@/types/rule-book';

// the setup replaces the translator with one that returns keys
vi.unmock('@/lib/i18n/translate/translator');

const SYSTEMS = Object.keys(PRESETS);

/** Every switch on: each card there is shows up */
const EVERYTHING = {
    criticals: { effects: true, doubleDice: true },
    initiative: { mode: 'roll' },
    saves: { proficiency: true },
    concentration: { enabled: true, dcCap: 30, rageBreaks: true },
    actions: { enabled: true, variant: '2024' },
    classes: { enabled: true },
    outOfCombat: { persistResources: true, xp: true, inspiration: true },
    encounters: { autoXp: true },
    items: { enabled: true },
    spellIngredients: { enabled: true, autoPay: true },
    deathSaves: { enabled: true, unitsDieAtZero: true },
    actionBudgets: {
        mode: 'own',
        budgets: [{ id: 'main', name: '', color: WORLD_SESSION_COLORS[0], perTurn: 1 }],
        costs: {},
        limits: [],
        recorded: 'keep',
        extraAttacks: 'each',
    },
};

const cards = async (
    rules: object,
    id: BookSectionId,
    locale: 'uk' | 'en' = 'uk'
): Promise<RuleCard[]> => {
    const found = (await buildRuleBook(rules, locale)).find((s) => s.id === id);

    return found?.kind === 'cards' ? found.cards : [];
};

/** Everything a player reads before opening the details */
function textsOf({
    exact: _exact,
    secret: _secret,
    results,
    steps,
    ...rest
}: RuleCard): string[] {
    return [
        ...(Object.values(rest) as string[]),
        ...(steps ?? []),
        ...(results ?? []).flatMap((r) => [r.label, r.text]),
    ];
}

describe('cards of the rule book', () => {
    it.each(SYSTEMS)('every mechanic section of %s has decided', (key) => {
        const undecided = Object.entries(sectionsOfSystem({ key }))
            .filter(
                ([name, s]) =>
                    s.mechanic && !s.playerHidden && !ELSEWHERE.has(name)
            )
            .filter(([name, s]) => s.book === undefined && !CORE_BOOKS[name])
            .map(([name]) => name);

        expect(undecided).toEqual([]);
    });

    it.each(
        SYSTEMS.flatMap((key) => LOCALES.map((l) => [key, l] as const))
    )('of %s in %s are plain words', async (key, locale) => {
        const out = await buildRuleBook(
            { system: { key }, ...EVERYTHING },
            locale
        );

        const texts = out.flatMap((s) =>
            s.kind === 'cards'
                ? s.cards.flatMap((card) =>
                      // the titles of this section are catalog names, brackets included
                      textsOf(s.id === 'system' ? { ...card, title: '' } : card)
                  )
                : []
        );

        expect(texts.length).toBeGreaterThan(0);
        expect(texts.filter((t) => !isPlain(t) || /[a-z]\.[a-z]/i.test(t))).toEqual(
            []
        );
    });

    it.each([
        [19, '19 або 20'],
        [20, '20'],
        [17, 'від 17 до 20'],
    ])('tells a critical hit on %i as %s', async (critOn, words) => {
        const settings = await cards(
            { system: { key: 'dnd5e' }, criticals: { critOn } },
            'settings'
        );

        expect(JSON.stringify(settings)).toContain(`На кубику ${words}"`);
    });

    it('leaves out what is switched off', async () => {
        const off = await cards({ system: { key: 'dnd5e' } }, 'settings');

        const on = await cards(
            { system: { key: 'dnd5e' }, ...EVERYTHING },
            'settings'
        );

        const titles = on.map((c) => c.title);

        for (const title of ['Концентрація', 'Рятунки від смерті']) {
            expect(titles).toContain(title);
            expect(off.map((c) => c.title)).not.toContain(title);
        }
    });

    it.each(SYSTEMS)('of an empty %s campaign tells how we play', async (key) => {
        const out = await buildRuleBook({ system: { key } }, 'uk');

        expect(out.map((s) => s.id)).toEqual(
            expect.arrayContaining(['system', 'settings'])
        );
    });
});
