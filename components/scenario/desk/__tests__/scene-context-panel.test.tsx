// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SceneContextPanel } from '../SceneContextPanel';

import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import common from '@/messages/uk/common.json';
import scenario from '@/messages/uk/scenario.json';
import scenarioDesk from '@/messages/uk/scenarioDesk.json';
import type { ScenarioPage } from '@/types/campaign/scenario';

enableRealIntl();

const active = vi.hoisted(() => ({
    session: null as null | { startedAt: string },
}));

vi.mock('@/lib/hooks/sessions', () => ({
    useActiveSession: () => ({ data: { session: active.session } }),
}));
vi.mock('@/components/dice/DiceRoller', () => ({
    DiceRoller: ({ label }: { label: string }) => <button>{label}</button>,
}));

vi.mock('../context/BattleTab', () => ({ BattleTab: () => null }));
vi.mock('../context/MediaTab', () => ({ MediaTab: () => null }));
vi.mock('../context/LocationTab', () => ({
    LocationTab: () => <div data-testid="location" />,
}));

afterEach(() => {
    cleanup();
    active.session = null;
    vi.useRealTimers();
});

const p = { type: 'doc' as const, content: [] };

const page = {
    id: 'pg',
    content: {
        legend: [],
        sections: [
            {
                id: 's1',
                title: 'S',
                played: false,
                rows: [
                    { id: 'done', story: p, notes: p, battleId: 'finished' },
                    { id: 'r', story: p, notes: p, battleId: 'b1' },
                ],
            },
        ],
    },
} as unknown as ScenarioPage;

const play = (status = 'prepared'): ScenarioPlay =>
    ({
        lookup: {
            decks: new Map(),
            battles: new Map([
                ['finished', { id: 'finished', status: 'completed' }],
                ['b1', { id: 'b1', status }],
            ]),
            show: null,
        },
        currentRow: null,
        runBattle: vi.fn(),
        pending: false,
    }) as unknown as ScenarioPlay;

const panel = (
    stub: ScenarioPlay,
    section: { activeId: string | null; nextLabel?: string; onNext?: () => void }
) => (
    <NextIntlClientProvider
        locale="uk"
        timeZone="Europe/Kyiv"
        messages={{ common, scenario, scenarioDesk }}
    >
        <SceneContextPanel
            campaignId="c"
            page={page}
            play={stub}
            section={section}
            layout="rail"
        />
    </NextIntlClientProvider>
);

describe('SceneContextPanel', () => {
    it('shows a muted line without a session', () => {
        render(panel(play(), { activeId: 's1' }));

        expect(screen.getByText('Немає активної сесії')).toBeTruthy();
    });

    it('ticks the session clock every second', () => {
        vi.useFakeTimers({ now: new Date('2026-01-01T10:12:34Z') });
        active.session = { startedAt: '2026-01-01T10:00:00Z' };

        render(panel(play(), { activeId: 's1' }));

        expect(screen.getByText('Сесія триває · 00:12:34')).toBeTruthy();

        act(() => void vi.advanceTimersByTime(1000));
        expect(screen.getByText('Сесія триває · 00:12:35')).toBeTruthy();
    });

    it('next section button calls the handler, disabled without one', () => {
        const onNext = vi.fn();

        const view = render(
            panel(play(), { activeId: 's1', nextLabel: '5.2', onNext })
        );

        fireEvent.click(screen.getByRole('button', { name: /Далі: 5\.2/ }));
        expect(onNext).toHaveBeenCalledOnce();

        view.rerender(panel(play(), { activeId: 's1' }));
        expect(
            screen.getByRole('button', { name: /Далі/ }).hasAttribute('disabled')
        ).toBe(true);
    });

    it('starts the first runnable battle of the active section', () => {
        const stub = play();

        render(panel(stub, { activeId: 's1' }));
        fireEvent.click(screen.getByRole('button', { name: /^Почати бій/ }));

        expect(stub.runBattle).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'r' })
        );
    });

    it('labels the call action and disables the button without a battle', () => {
        const view = render(panel(play('active'), { activeId: 's1' }));

        expect(
            screen.getByRole('button', { name: /^Покликати в бій/ })
        ).toBeTruthy();

        view.rerender(panel(play('completed'), { activeId: 's1' }));
        expect(
            screen
                .getByRole('button', { name: /^Почати бій/ })
                .hasAttribute('disabled')
        ).toBe(true);
    });

    it('mounts the location tab only once visited and keeps it', () => {
        render(panel(play(), { activeId: 's1' }));

        expect(screen.queryByTestId('location')).toBeNull();

        const tab = (name: string) =>
            fireEvent.mouseDown(screen.getByRole('tab', { name }));

        tab('Локація');
        tab('Бій');
        expect(screen.getByTestId('location')).toBeTruthy();
    });

    it('has the dice action, three tabs and the tour anchor', () => {
        const { container } = render(panel(play(), { activeId: 's1' }));

        expect(
            screen.getByRole('button', { name: 'Кинути кубики' })
        ).toBeTruthy();
        expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
            'Медіа',
            'Бій',
            'Локація',
        ]);
        expect(
            container.querySelector('[data-tour="scenario.dock"]')
        ).toBeTruthy();
    });

    it('names the battle and prefers the active section over the slide on screen', () => {
        const stub = play();

        (stub.lookup.battles as Map<string, object>).set('b2', {
            id: 'b2',
            name: 'Міст',
            status: 'prepared',
        });
        stub.currentRow = { id: 'elsewhere', battleId: 'b2' } as never;
        (stub.lookup.battles as Map<string, object>).set('b1', {
            id: 'b1',
            name: 'Узлісся',
            status: 'prepared',
        });

        render(panel(stub, { activeId: 's1' }));

        const button = screen.getByRole('button', {
            name: 'Почати бій: Узлісся',
        });

        expect(button.title).toBe('Почати бій: Узлісся');
        fireEvent.click(button);
        expect(stub.runBattle).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'r' })
        );
    });
});
