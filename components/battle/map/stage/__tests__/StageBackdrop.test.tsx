// @vitest-environment happy-dom
import { cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StageBackdrop } from '../StageBackdrop';
import { useStageArt } from '../useStageArt';

import { paintCells } from '@/lib/utils/battle/look/paint';
import type { BattleMapConfig } from '@/types/battle/grid';

vi.mock('../../art/ArtCanvas', () => ({ ArtCanvas: () => <canvas data-art-canvas /> }));
vi.mock('../../layers/MapBackground', () => ({ MapBackground: () => <div data-map-background /> }));
vi.mock('../../layers/TerrainAnimLayer', () => ({ TerrainAnimLayer: () => <div data-anim /> }));

afterEach(cleanup);

const layout = {
    win: { x: 0, y: 0 },
    size: { width: 400, height: 300 },
    pxPerUnit: 1,
    detail: 1,
    rotated: false,
    phone: false,
    window: null,
};

const base: BattleMapConfig = {
    cols: 6,
    rows: 6,
    background: '/maps/own.webp',
    opacity: 0.3,
    artBaked: true,
    terrainAnimUrl: '/maps/anim.png',
};

function draw(map: BattleMapConfig) {
    const art = renderHook(() => useStageArt(map, null)).result.current;

    return render(
        <StageBackdrop map={map} art={art} layout={layout} cellPx={40} showDefault />
    ).container;
}

const order = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-map-background],[data-anim],[data-art-canvas]')].map(
        (el) => Object.keys((el as HTMLElement).dataset)[0]
    );

const look = paintCells({ floor: 0, wall: '' }, [{ x: 1, y: 1 }], 7, base);

describe('StageBackdrop', () => {
    it('keeps the map picture under painted cells', () => {
        expect(order(draw({ ...base, look }))).toEqual(['mapBackground', 'anim', 'artCanvas']);
    });

    it('keeps it for a one-cell look stored with the default floor', () => {
        const stored = { ...base, look: { ...look, floor: 1, wall: 'stone' } };

        expect(order(draw(stored))).toEqual(['mapBackground', 'anim', 'artCanvas']);
    });

    it('replaces the picture when the DM filled the whole floor', () => {
        const filled = { ...base, look: { floor: 7, wall: 'stone', zones: [] } };

        expect(order(draw(filled))).toEqual(['artCanvas']);
    });

    it('brings the old look back when the textures are reset', () => {
        expect(order(draw(base))).toEqual(['mapBackground', 'anim']);
    });
});
