// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorldStylePanel } from '../WorldStylePanel';

import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

vi.mock('@/lib/hooks/terrain/useStylePreviews', () => ({ useStylePreviews: () => new Map() }));

const setup = (patch: Record<string, unknown> = {}) => {
    const api = { scene: { ...emptyWorldScene({ w: 1536, h: 1024 }, 'color', 1), ...patch }, tool: 'world-ground', updateScene: vi.fn() };

    render(<WorldStylePanel api={api as never} />);

    return api;
};

describe('WorldStylePanel', () => {
    afterEach(cleanup);

    it('switches the tone for a painted colour world', () => {
        const api = setup({ atlasTone: 'bright' });

        expect(screen.getByRole('button', { name: 'terrain.world.map.tone.bright', pressed: true })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.map.tone.inkarnate' }));

        expect(api.updateScene).toHaveBeenCalledWith({ atlasTone: 'inkarnate' });
    });

    it.each([
        ['schematic look', { stampLook: 'schematic' }],
        ['ink style', { style: 'ink' }],
    ])('shows the tone disabled with an explanation for %s', (_n, patch) => {
        setup(patch);

        const tile = screen.getByRole('button', { name: 'terrain.world.map.tone.bright' }) as HTMLButtonElement;

        expect(tile.disabled).toBe(true);
        expect(screen.getByText('terrain.world.map.toneDisabled')).toBeTruthy();
    });

    it('writes worldScale, look and style through updateScene', () => {
        const api = setup();

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.scale.3' }));
        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.map.look.schematic' }));
        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.map.style.ink' }));

        expect(api.updateScene).toHaveBeenCalledWith({ worldScale: 3 });
        expect(api.updateScene).toHaveBeenCalledWith({ stampLook: 'schematic' });
        expect(api.updateScene).toHaveBeenCalledWith({ style: 'ink' });
    });

    it('shows each card its own static frame and falls back to the live preview when a frame is missing', () => {
        setup();

        const tile = screen.getByRole('button', { name: 'terrain.world.map.look.schematic' });

        const img = tile.querySelector('img') as HTMLImageElement;

        expect(decodeURIComponent(img.src)).toContain('look-schematic.webp');

        fireEvent.error(img);

        expect(tile.querySelector('img')).toBeNull();
    });
});
