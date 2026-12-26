// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { ActionGrid } from '@/components/battle/turn/ActionGrid';
import { MyTurnControls } from '@/components/battle/turn/MyTurnControls';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const turn = {
    phase: 'acting',
    status: { actionUsed: false, bonusAvailable: true, skipped: false },
    strikeAndReturn: { available: false, run: vi.fn() },
    actions: { endTurn: vi.fn() },
} as never;

const grid = (order?: string[]) => {
    const actions = { attack: vi.fn(), magic: vi.fn(), bonus: vi.fn() };

    render(
        <ActionGrid
            turn={turn}
            pending={false}
            available={{ magic: true, bonus: true }}
            actions={actions}
            order={order}
            hotkeys={{ enabled: true, close: vi.fn() }}
        />
    );

    return actions;
};

const labels = () =>
    screen.getAllByRole('button').map((b) => b.textContent ?? '');

describe('order of the actions', () => {
    afterEach(cleanup);

    it('without an order the tiles and digits are as before', () => {
        const actions = grid();

        expect(labels()[0]).toMatch(/Атака.*1|Атака1/);
        fireEvent.keyDown(document, { key: '1', code: 'Digit1' });
        expect(actions.attack).toHaveBeenCalled();
    });

    it('digit 1 runs the first tile of the order', () => {
        const actions = grid(['magic', 'unknown']);

        expect(labels()[0]).toContain('Магія');
        fireEvent.keyDown(document, { key: '1', code: 'Digit1' });
        expect(actions.magic).toHaveBeenCalled();
        expect(actions.attack).not.toHaveBeenCalled();
    });

    it('the stored order reaches the phone layout of the turn', () => {
        const scene = fakeScene({ isMyTurn: true });

        const client = new QueryClient({
            defaultOptions: { queries: { retry: false, enabled: false } },
        });

        client.setQueryData(uiLayoutKeys.view('c1'), {
            version: 1,
            layout: { v: 1, battle: { actions: ['bonus'] } },
        });

        const Scene = scene.wrapper;

        render(<MyTurnControls hero={scene.me} />, {
            wrapper: ({ children }) => (
                <Scene>
                    <QueryClientProvider client={client}>
                        {children}
                    </QueryClientProvider>
                </Scene>
            ),
        });

        const tiles = labels();

        expect(tiles.findIndex((t) => t.includes('Бонус'))).toBeLessThan(
            tiles.findIndex((t) => t.includes('Атака'))
        );
    });
});
