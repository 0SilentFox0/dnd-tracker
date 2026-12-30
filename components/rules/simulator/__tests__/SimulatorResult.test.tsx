// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SimulatorResult } from '../SimulatorResult';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type {
    SideSummary,
    SimReport,
} from '@/lib/utils/battle/simulation/types';

enableRealIntl();

afterEach(cleanup);

const side = (over: Partial<SideSummary> = {}): SideSummary => ({
    battles: 200,
    unfinished: 0,
    winRate: 0.77,
    rounds: 5.2,
    standing: 2.6,
    heroes: [{ id: 'hero:1', downRate: 0.18, damage: 34, hpShare: 0.61 }],
    ...over,
});

const show = (report: Partial<SimReport>) =>
    renderWithIntl(
        <SimulatorResult
            report={{
                stored: side(),
                draft: side({ winRate: 0.61 }),
                verdict: 'worse',
                stopped: null,
                ...report,
            }}
            heroes={[{ id: 'hero:1', name: 'Maya' }]}
        />,
        { locale: 'uk', namespaces: ['rulesSimulator'] }
    );

describe('SimulatorResult', () => {
    it.each([
        ['better', 'Герої перемагають частіше'],
        ['worse', 'Герої перемагають рідше'],
        ['shorter', /Перемог приблизно однаково.*коротші/],
        ['longer', /Перемог приблизно однаково.*довші/],
        ['same', 'Різниці в перемогах і раундах не видно (боїв: 200)'],
        ['untouched', 'Бій цих змін не бачить'],
    ] as const)('words the verdict %s', async (verdict, text) => {
        await show({ verdict });

        expect(screen.getByText(text)).toBeTruthy();
    });

    it('shows one column when nothing changed', async () => {
        await show({ draft: null, verdict: null });

        expect(screen.getByText('Змін ще немає')).toBeTruthy();
        expect(screen.queryByText('Чернетка')).toBeNull();
        expect(screen.getByText('5,2')).toBeTruthy();
    });

    it.each([
        ['user', /Зупинено: зіграно боїв на кожні правила — 200/],
        ['time', /Прогін зупинено за часом/],
    ] as const)('says who stopped the run: %s', async (stopped, text) => {
        await show({ stopped });

        expect(screen.getByText(text)).toBeTruthy();
    });

    it('names unfinished battles only when there are some', async () => {
        await show({});

        expect(screen.queryByText('Незавершених боїв')).toBeNull();

        cleanup();
        await show({ draft: side({ unfinished: 3 }) });

        expect(screen.getByText('Незавершених боїв')).toBeTruthy();
    });
});
