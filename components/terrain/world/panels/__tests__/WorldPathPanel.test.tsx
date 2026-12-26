// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorldPathPanel } from '../WorldPathPanel';

import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

vi.mock('@/lib/hooks/terrain/world/useWorldSwatches', () => ({
    useWorldSwatches: (ids: readonly string[]) => new Map(ids.map((id) => [id, `data:image/webp;base64,${id}`])),
}));

const setup = (tool: string, onRoadStyle = vi.fn()) => {
    const api = { scene: emptyWorldScene({ w: 1536, h: 1024 }, 'color', 1), tool, updateScene: vi.fn() };

    render(<WorldPathPanel api={api as never} widthOf={() => 5} onChange={vi.fn()} roadStyle="tract" onRoadStyle={onRoadStyle} />);

    return onRoadStyle;
};

describe('WorldPathPanel', () => {
    afterEach(cleanup);

    it('road offers tract and trail swatches', () => {
        const onRoadStyle = setup('road');

        expect(screen.getByAltText('terrain.world.path.kind.tract')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'terrain.world.path.kind.tract', pressed: true })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.path.kind.trail' }));

        expect(onRoadStyle).toHaveBeenCalledWith('trail');
    });

    it('river shows its own swatch', () => {
        setup('river');

        expect(screen.getByAltText('terrain.world.path.types.river')).toBeTruthy();
    });

    it('renders nothing for other tools', () => {
        setup('world-ground');

        expect(screen.queryByRole('slider')).toBeNull();
    });
});
