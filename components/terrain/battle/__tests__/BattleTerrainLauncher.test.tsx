// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleTerrainLauncher } from '../BattleTerrainLauncher';

const freshBase = vi.fn(async (mapId: string) => ({ name: 'Cave', expectedVersion: 9, walls: ['0:0:e'], mapId }));

vi.mock('@/lib/hooks/battle-maps', () => ({
    useFreshMapSaveBase: () => freshBase,
}));

vi.mock('../BattleTerrainEditor', () => ({
    BattleTerrainEditor: ({ onClose, getSaveBase }: { onClose(saved: boolean): void; getSaveBase(): Promise<unknown> }) => {
        const out = { current: null as HTMLOutputElement | null };

        return (
            <div>
                <button onClick={() => onClose(true)}>close-saved</button>
                <button onClick={() => onClose(false)}>close-plain</button>
                <button
                    onClick={async () => {
                        if (out.current) out.current.textContent = JSON.stringify(await getSaveBase());
                    }}
                >
                    read-base
                </button>
                <output data-testid="base" ref={(el) => void (out.current = el)} />
            </div>
        );
    },
}));

afterEach(cleanup);

function host(dirty = false) {
    return {
        owned: false,
        dirty,
        refresh: vi.fn(async () => undefined),
        generated: null,
        clearGenerated: vi.fn(),
        draft: {
            editor: { state: { map: { cols: 2, rows: 2 } } },
        },
    };
}

const mount = (h: ReturnType<typeof host>) =>
    render(<BattleTerrainLauncher campaignId="c" mapId="m" host={h as never} />);

describe('BattleTerrainLauncher', () => {
    it('refreshes the map instead of reloading the page after a saved session', () => {
        const h = host();

        mount(h);
        fireEvent.click(screen.getByRole('button', { name: 'terrain.battle.open' }));
        fireEvent.click(screen.getByText('close-saved'));

        expect(h.refresh).toHaveBeenCalledTimes(1);
    });

    it('opens a generated scene at once and clears it on close', () => {
        const h = { ...host(), generated: { scene: {}, masks: {} } as never };

        mount(h);
        fireEvent.click(screen.getByText('close-plain'));

        expect(h.clearGenerated).toHaveBeenCalledTimes(1);
    });

    it('does not refresh when nothing was saved, and builds the save base from the server copy', async () => {
        const h = host();

        mount(h);
        fireEvent.click(screen.getByRole('button', { name: 'terrain.battle.open' }));
        fireEvent.click(screen.getByText('read-base'));

        await waitFor(() => expect(screen.getByTestId('base').textContent).not.toBe(''));

        expect(freshBase).toHaveBeenCalledWith('m');
        expect(JSON.parse(screen.getByTestId('base').textContent ?? '')).toMatchObject({ expectedVersion: 9, walls: ['0:0:e'] });

        fireEvent.click(screen.getByText('close-plain'));

        expect(h.refresh).not.toHaveBeenCalled();
    });

    it('blocks opening while the host has unsaved edits', () => {
        mount(host(true));

        expect(screen.getByRole('button', { name: 'terrain.battle.open' })).toBeDisabled();
        expect(screen.getByText('terrain.battle.saveFirst')).toBeTruthy();
    });
});
