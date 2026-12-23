// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleTab } from '../context/BattleTab';

import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import dashboard from '@/messages/uk/dashboard.json';
import scenario from '@/messages/uk/scenario.json';
import scenarioDesk from '@/messages/uk/scenarioDesk.json';
import type { ScenarioPage } from '@/types/scenario';

enableRealIntl();

afterEach(cleanup);

const row = (id: string, battleId?: string) => ({ id, battleId });

const pageOf = (...rows: ReturnType<typeof row>[]) =>
    ({
        id: 'pg',
        content: { sections: [{ id: 's', rows }] },
    }) as unknown as ScenarioPage;

const play = (): ScenarioPlay =>
    ({
        lookup: {
            battles: new Map([
                ['b1', { id: 'b1', name: 'Узлісся', status: 'prepared' }],
                ['b2', { id: 'b2', name: 'Міст', status: 'completed' }],
            ]),
            show: null,
        },
        runBattle: vi.fn(),
        pending: false,
    }) as unknown as ScenarioPlay;

const tab = (page: ScenarioPage, stub = play()) =>
    render(
        <NextIntlClientProvider
            locale="uk"
            messages={{ dashboard, scenario, scenarioDesk }}
        >
            <BattleTab campaignId="c" page={page} play={stub} />
        </NextIntlClientProvider>
    );

describe('BattleTab', () => {
    it('shows an empty state', () => {
        tab(pageOf(row('r')));

        expect(screen.getByText('У сцені немає боїв')).toBeTruthy();
    });

    it('lists each bound battle once with status, start and open link', () => {
        const stub = play();

        tab(pageOf(row('r1', 'b1'), row('r2', 'b1'), row('r3', 'b2')), stub);

        expect(screen.getAllByText('Узлісся')).toHaveLength(1);
        expect(screen.getByText('Міст')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Почати бій' }));
        expect(stub.runBattle).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'r1' })
        );
        expect(screen.getAllByRole('button')).toHaveLength(1);

        const links = screen.getAllByRole('link');

        expect(links.map((l) => l.getAttribute('href'))).toEqual([
            '/campaigns/c/battles/b1',
            '/campaigns/c/battles/b2',
        ]);
        expect(links[0].getAttribute('target')).toBe('_blank');
    });

    it('marks a deleted battle', () => {
        tab(pageOf(row('r', 'gone')));

        expect(screen.getByText('Бій недоступний')).toBeTruthy();
    });
});
