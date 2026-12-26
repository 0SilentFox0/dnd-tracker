// @vitest-environment happy-dom
import type { ReactElement } from 'react';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { UnitPreviewCard } from '@/components/units/form/preview/UnitPreviewCard';
import { UnitBasicInfo } from '@/components/units/form/UnitBasicInfo';
import { UnitCard } from '@/components/units/list/card/UnitCard';
import { UnitPageHero } from '@/components/units/page/UnitPageHero';
import grimUnits from '@/data/templates/grim-d100/units.json';
import type { Locale } from '@/lib/i18n/config';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { statColumnFillOf } from '@/lib/utils/rules/systems/stats';
import { unitCardModel } from '@/lib/utils/units/view/card-model';
import { unitPageModel } from '@/lib/utils/units/view/page-model';
import type { Unit } from '@/types/content/units';

enableRealIntl();

afterEach(cleanup);

const system = ruleSystemOf({ system: { key: 'wfrp' } });

// a stored row: the columns nobody owns hold the defaults of the table
const drake = {
    id: 'u1',
    campaignId: 'c1',
    raceId: null,
    ...statColumnFillOf(system),
    proficiencyBonus: 2,
    minTargets: 1,
    maxTargets: 1,
    attacks: [],
    immunities: [],
    knownSpells: [],
    avatar: null,
    cr: null,
    xp: null,
    ...grimUnits.find((u) => u.name === 'Cinder Drake'),
    abilities: undefined,
} as unknown as Unit;

const PROFILE = {
    en: 'WS 62 BS 40 S 60 T 58 I 45 Ag 30 Dex 10 Int 25 WP 55 Fel 15',
    uk: 'ВЗ 62 СТ 40 С 60 Ст 58 Ін 45 Сп 30 Мт 10 Інт 25 Вл 55 Чр 15',
};

const FOREIGN =
    /\bAC\b|КЗ|КБ|Armor|\bSTR\b|\bCHA\b|СИЛ|ХАР|\bLevel\b|Рівень|\bCR\b|Speed|Швидкість|Initiative\b|\bHP\b|Hit Points|Здоров/;

const show = (ui: ReactElement, locale: Locale) =>
    renderWithIntl(<ConfirmProvider>{ui}</ConfirmProvider>, {
        locale,
        namespaces: ['common', 'validation', 'units', 'gameTerms', 'abilities'],
    });

/** Texts in reading order, a space between the elements */
const read = (root: Element) =>
    [...root.querySelectorAll('*')]
        .flatMap((el) => [...el.childNodes])
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent?.trim())
        .filter(Boolean)
        .join(' ');

const SCREENS: [string, ReactElement][] = [
    ['list card', <UnitCard key="c" unit={drake} campaignId="c1" system={system} />],
    ['page', <UnitPageHero key="p" model={unitPageModel(drake, system)} />],
    ['form preview', <UnitPreviewCard key="f" data={drake} system={system} />],
];

describe('a shipped Grim creature', () => {
    it('has its ten characteristics, its Move and nothing of another system in the model', () => {
        const model = unitCardModel(drake, system);

        expect(
            model.scores.map(({ key, value }) => [key, value])
        ).toEqual([
            ['ws', 62],
            ['bs', 40],
            ['s', 60],
            ['t', 58],
            ['i', 45],
            ['ag', 30],
            ['dex', 10],
            ['int', 25],
            ['wp', 55],
            ['fel', 15],
        ]);
        expect(model.scores.some((s) => 'mod' in s)).toBe(false);
        expect(model.scores.filter((s) => s.high).map((s) => s.key)).toEqual([
            'ws',
            's',
            't',
            'wp',
        ]);
        expect(model.hp).toBe(84);
        expect(model.move?.value).toBe(6);
        expect(model).toMatchObject({
            level: null,
            ac: null,
            stats: { initiative: null, speed: null, cr: null, xp: null },
        });
    });

    it.each(
        SCREENS.flatMap(([name, ui]) =>
            (['en', 'uk'] as const).map((locale) => ({ name, ui, locale }))
        )
    )('$name in $locale', async ({ ui, locale }) => {
        const { container } = await show(ui, locale);

        const text = read(container);

        expect(text).toContain(PROFILE[locale]);
        expect(text).toMatch(locale === 'en' ? /Wounds/ : /Рани/);
        expect(text).toMatch(locale === 'en' ? /Move/ : /Рух/);
        expect(text).toContain('84');
        expect(text).not.toMatch(FOREIGN);
    });

    it('a rating left in the row is not a challenge rating here', () => {
        const model = unitCardModel({ ...drake, cr: 3, xp: 700 }, system);

        expect(model.stats).toMatchObject({ cr: null, xp: null });
    });

    it('its form asks for no value the rules never read', async () => {
        await show(
            <UnitBasicInfo
                formData={drake}
                options={{ races: [], systemDef: system }}
                onChange={() => {}}
            />,
            'en'
        );

        expect(screen.getByLabelText(/^Wounds/)).toBeTruthy();
        expect(screen.queryByLabelText(/\bHP\b/)).toBeNull();

        for (const name of [/Armor class/, /^Speed/, /^Initiative/, /Proficiency/])
            expect(screen.queryByLabelText(name)).toBeNull();
    });
});
