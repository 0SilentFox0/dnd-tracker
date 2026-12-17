// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleTerrainLauncher } from '../BattleTerrainLauncher';

vi.mock('../BattleTerrainEditor', () => ({
    BattleTerrainEditor: ({ onClose, getSaveBase }: { onClose(saved: boolean): void; getSaveBase(): unknown }) => (
        <div>
            <button onClick={() => onClose(true)}>close-saved</button>
            <button onClick={() => onClose(false)}>close-plain</button>
            <output data-testid="base">{JSON.stringify(getSaveBase())}</output>
        </div>
    ),
}));

afterEach(cleanup);

function host(version: number) {
    return {
        owned: false,
        refresh: vi.fn(async () => undefined),
        generated: null,
        clearGenerated: vi.fn(),
        draft: {
            version,
            name: { value: ' Cave ' },
            editor: { state: { map: { cols: 2, rows: 2 }, value: { cols: 2, rows: 2, walls: ['0:0:e'], bars: [] } } },
        },
    };
}

const mount = (h: ReturnType<typeof host>) =>
    render(<BattleTerrainLauncher campaignId="c" mapId="m" host={h as never} />);

describe('BattleTerrainLauncher', () => {
    it('refreshes the map instead of reloading the page after a saved session', () => {
        const h = host(7);

        mount(h);
        fireEvent.click(screen.getByRole('button', { name: 'terrain.battle.open' }));
        fireEvent.click(screen.getByText('close-saved'));

        expect(h.refresh).toHaveBeenCalledTimes(1);
    });

    it('opens a generated scene at once and clears it on close', () => {
        const h = { ...host(7), generated: { scene: {}, masks: {} } as never };

        mount(h);
        fireEvent.click(screen.getByText('close-plain'));

        expect(h.clearGenerated).toHaveBeenCalledTimes(1);
    });

    it('does not refresh when nothing was saved, and builds the save base from the current draft', () => {
        const h = host(7);

        mount(h);
        fireEvent.click(screen.getByRole('button', { name: 'terrain.battle.open' }));

        expect(JSON.parse(screen.getByTestId('base').textContent ?? '')).toMatchObject({
            name: 'Cave',
            expectedVersion: 7,
            walls: ['0:0:e'],
        });

        fireEvent.click(screen.getByText('close-plain'));

        expect(h.refresh).not.toHaveBeenCalled();
    });
});
