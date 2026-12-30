// @vitest-environment happy-dom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SimulatorDialog } from '../SimulatorDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { useRulesSimulation } from '@/lib/hooks/rules-simulation';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

const sim = vi.hoisted(() => ({ run: vi.fn(), stop: vi.fn() }));

vi.mock('@/lib/hooks/rules-simulation', () => ({
    useRulesSimulation: vi.fn(),
    useSimulationEnemies: () => ({
        selection: { from: 'auto' },
        pending: false,
    }),
}));

enableRealIntl();

beforeEach(() => {
    mockMatchMedia(false);
    sim.run.mockReset();
    vi.mocked(useRulesSimulation).mockReturnValue({
        state: { phase: 'idle', done: 0, total: 0 },
        ...sim,
    });
});

afterEach(cleanup);

const show = (hasHeroes: boolean, open = true) =>
    renderWithIntl(
        <SimulatorDialog
            campaignId="c1"
            patch={{}}
            choice={{
                value: { source: 'auto', battleId: '', picks: [] },
                set: () => {},
            }}
            hasHeroes={hasHeroes}
            open={open}
            onOpenChange={() => {}}
        />,
        { locale: 'uk', namespaces: ['common', 'rulesSimulator'] }
    );

describe('SimulatorDialog', () => {
    it('runs on opening and says what is not counted', async () => {
        await show(true);

        await waitFor(() =>
            expect(sim.run).toHaveBeenCalledWith({}, { from: 'auto' })
        );
        expect(screen.getByText(/Не враховано: рух, мапа/)).toBeTruthy();
    });

    it('points a campaign without heroes to the new hero page', async () => {
        await show(false);

        expect(
            screen.getByRole('link', { name: 'Створити героя' })
        ).toHaveProperty(
            'href',
            expect.stringContaining('/campaigns/c1/dm/characters/new')
        );
        expect(sim.run).not.toHaveBeenCalled();
    });

    it('offers a retry after a failed request', async () => {
        vi.mocked(useRulesSimulation).mockReturnValue({
            state: { phase: 'failed', done: 0, total: 0, error: 'нема' },
            ...sim,
        });

        await show(true);

        expect(screen.getByRole('alert').textContent).toBe('нема');
        expect(
            screen.getByRole('button', { name: 'Прогнати ще раз' })
        ).toBeTruthy();
    });

    it('does nothing while closed', async () => {
        await show(true, false);

        expect(sim.run).not.toHaveBeenCalled();
    });
});
