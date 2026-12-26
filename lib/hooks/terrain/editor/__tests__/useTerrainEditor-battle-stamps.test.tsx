// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useTerrainEditor } from '../useTerrainEditor';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { stampMiddle } from '@/lib/utils/terrain/stamp-box';
import type { TerrainMode } from '@/types/maps/terrain';

function open(mode: TerrainMode, type: string, brush: { size: number; density: number }) {
    const scene = emptyScene(mode, { w: 320, h: 320 }, 'color', 7, 'grass');

    const masks = createMaskSet(320, 320, 1);

    const { result } = renderHook(() => useTerrainEditor({ scene, masks, mode }));

    act(() => {
        result.current.setTool('stamp');
        result.current.setStampType(type);
        result.current.setBrush(brush);
    });

    return {
        click: (x: number, y: number) => {
            act(() => result.current.pointer.down({ x, y }));
            act(() => result.current.pointer.up({ x, y }));
        },
        scene: () => result.current.sceneDraft,
    };
}

describe('stamps of the battle painter', () => {
    it('a boulder clicked into a cell is drawn in it and blocks it', () => {
        const { click, scene } = open('battle', 'boulder', { size: 1, density: 0.5 });

        click(15.5 * 16, 2.5 * 16);

        const [stamp] = scene().stamps;

        const middle = stampMiddle(scene(), stamp);

        expect(Math.hypot(middle.x - 15.5 * 16, middle.y - 2.5 * 16)).toBeLessThanOrEqual(1);
        expect(deriveTerrainMechanics({ scene: scene(), coverage: new Float32Array(0) }).blocked).toEqual(['15:2']);
    });

    it('a second click on the same place adds nothing: the gap is measured between the pictures', () => {
        const { click, scene } = open('battle', 'tree-top', { size: 1, density: 0.5 });

        click(100, 100);
        click(100, 100);

        expect(scene().stamps).toHaveLength(1);
    });

    it('a spray stays in the circle of the brush', () => {
        const { click, scene } = open('battle', 'tree-top', { size: 60, density: 1 });

        click(160, 160);

        const { stamps } = scene();

        expect(stamps.length).toBeGreaterThan(3);

        for (const s of stamps) {
            const { x, y } = stampMiddle(scene(), s);

            expect(Math.hypot(x - 160, y - 160)).toBeLessThanOrEqual(60.001);
        }
    });

    it('on a world map a stamp still stands on the point', () => {
        const { click, scene } = open('world', 'castle', { size: 1, density: 0.5 });

        click(100, 100);

        const [{ x, y }] = scene().stamps;

        expect(Math.hypot(x - 100, y - 100)).toBeLessThanOrEqual(1);
    });

    it('one click is not the copy of the previous one', () => {
        const { click, scene } = open('battle', 'boulder', { size: 1, density: 0.5 });

        for (let i = 0; i < 6; i++) click(20 + i * 48, 40);

        const looks = scene().stamps.map(({ x: _x, y: _y, ...look }) => JSON.stringify(look));

        expect(looks).toHaveLength(6);
        expect(new Set(looks).size).toBeGreaterThan(1);
    });
});

