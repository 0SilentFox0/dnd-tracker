// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SimulatorDialog } from '../SimulatorDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import type { EnemyChoice } from '@/lib/hooks/rules-simulation';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

const sim = vi.hoisted(() => ({
    run: vi.fn(),
    units: { data: undefined as object[] | undefined, isLoading: true },
    battles: { data: [] as object[], isLoading: false },
}));

vi.mock(
    '@/lib/hooks/rules-simulation/useRulesSimulation',
    () => ({
        useRulesSimulation: () => ({
            state: { phase: 'idle', done: 0, total: 0 },
            run: sim.run,
            stop: vi.fn(),
        }),
    })
);
vi.mock('@/lib/hooks/units', () => ({ useUnitsCompact: () => sim.units }));
vi.mock('@/lib/hooks/battles', () => ({ useBattleBriefs: () => sim.battles }));

enableRealIntl();

beforeEach(() => {
    mockMatchMedia(false);
    sim.run.mockReset();
    sim.units = { data: [{ id: 'orc', name: 'Орк' }], isLoading: false };
});

afterEach(cleanup);

const list: EnemyChoice = {
    source: 'list',
    battleId: '',
    picks: [
        { unitId: 'orc', quantity: 3 },
        { unitId: 'gone', quantity: 2 },
    ],
};

function Screen({ initial, open }: { initial: EnemyChoice; open: boolean }) {
    const [value, set] = useState(initial);

    return (
        <SimulatorDialog
            campaignId="c1"
            patch={{}}
            choice={{ value, set }}
            hasHeroes
            open={open}
            onOpenChange={() => {}}
        />
    );
}

const show = (initial: EnemyChoice) =>
    renderWithIntl(<Screen initial={initial} open />, {
        locale: 'uk',
        namespaces: ['common', 'rulesSimulator'],
    });

const orcs = { from: 'list', units: [{ unitId: 'orc', quantity: 3 }] };

describe('the kept choice of enemies', () => {
    it('opens with the manual list, without creatures that are gone', async () => {
        await show(list);

        await waitFor(() => expect(sim.run).toHaveBeenCalledWith({}, orcs));
        expect(sim.run).toHaveBeenCalledTimes(1);
        expect(screen.getByText('Разом 3 з 20')).toBeTruthy();
    });

    it('waits for the creatures before the first run', async () => {
        sim.units = { data: undefined, isLoading: true };

        await show(list);

        expect(sim.run).not.toHaveBeenCalled();
        expect(
            screen.getByRole('button', { name: 'Прогнати' })
        ).toHaveProperty('disabled', true);
    });

    it('does not run a battle that is gone', async () => {
        await show({ source: 'battle', battleId: 'old', picks: [] });

        expect(sim.run).not.toHaveBeenCalled();
        expect(screen.getByText('Підготовлених боїв немає')).toBeTruthy();
    });
});
