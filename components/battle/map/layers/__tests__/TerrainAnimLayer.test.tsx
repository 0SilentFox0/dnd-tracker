// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerrainAnimLayer } from '../TerrainAnimLayer';

const h = vi.hoisted(() => ({
    quality: 'live' as 'live' | 'still' | 'flat',
    anim: null as unknown,
    canvas: vi.fn(),
    url: undefined as unknown,
}));

vi.mock('../../art/AnimatedFloorCanvas', () => ({
    AnimatedFloorCanvas: (props: { mode: string }) => {
        h.canvas(props);

        return <i data-testid="anim" data-mode={props.mode} />;
    },
}));
vi.mock('@/lib/hooks/common', () => ({ useFogQuality: () => h.quality }));
vi.mock('@/lib/hooks/terrain/useTerrainAnim', () => ({
    useTerrainAnim: (url: unknown) => {
        h.url = url;

        return h.anim;
    },
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    h.quality = 'live';
    h.anim = null;
});

const map = {
    cols: 4,
    rows: 4,
    backgroundCols: 4,
    backgroundRows: 4,
    artBaked: true,
    terrainAnimUrl: 'https://cdn/anim.png',
} as const;

const anim = { groups: [{ code: 1 }], assets: { get: () => undefined } };

describe('TerrainAnimLayer', () => {
    it('renders nothing until the anim layers are loaded', () => {
        const { container } = render(<TerrainAnimLayer map={map} cellPx={32} />);

        expect(container.innerHTML).toBe('');
        expect(h.url).toBe('https://cdn/anim.png');
    });

    it('does not ask for the mask on a map that is not baked', () => {
        render(<TerrainAnimLayer map={{ ...map, artBaked: false as never }} cellPx={32} />);

        expect(h.url).toBeNull();
    });

    it('does not stretch the mask over a map of another size', () => {
        render(<TerrainAnimLayer map={{ ...map, cols: 6 }} cellPx={32} />);

        expect(h.url).toBeNull();
    });

    it('animates live, shows one still frame for reduced motion and nothing on weak devices', () => {
        h.anim = anim;

        const live = render(<TerrainAnimLayer map={map} cellPx={32} />);

        expect(live.getByTestId('anim').getAttribute('data-mode')).toBe('live');
        expect(h.canvas.mock.calls[0][0].css).toEqual({ width: 128, height: 128 });
        cleanup();

        h.quality = 'still';

        expect(render(<TerrainAnimLayer map={map} cellPx={32} />).getByTestId('anim').getAttribute('data-mode')).toBe('still');
        cleanup();

        h.quality = 'flat';

        expect(render(<TerrainAnimLayer map={map} cellPx={32} />).queryByTestId('anim')).toBeNull();
    });
});
