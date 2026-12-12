import { describe, expect, it } from 'vitest';

import { cellAt, createDraft, draftToScene } from '../draft';

import { decodeFloors } from '@/lib/utils/battle/map-art/floors';
import { clipScene } from '@/lib/utils/battle/map-art/scene';

const ambient = { tint: '#000000', darkness: 0 };

describe('draftToScene', () => {
    it('encodes an empty draft without floor chunks', () => {
        const scene = draftToScene(createDraft({ cols: 20, rows: 20 }), ambient);

        expect(scene.floors).toEqual({});
        expect(scene.ambient).toEqual(ambient);
    });

    it('writes every cell across chunk borders and nothing outside the map', () => {
        const d = createDraft({ cols: 20, rows: 20 });

        d.floor.fill(7);

        const scene = draftToScene(d, ambient);

        const chunks = decodeFloors(scene.floors);

        const at = (x: number, y: number) =>
            chunks[`${Math.floor(x / 16)}:${Math.floor(y / 16)}`]?.[
                (y % 16) * 16 + (x % 16)
            ];

        for (let y = 0; y < 20; y++)
            for (let x = 0; x < 20; x++) expect(at(x, y)).toBe(7);

        expect(at(20, 0)).toBe(0);
        expect(at(0, 20)).toBe(0);
    });

    it('produces a scene that clipScene leaves untouched', () => {
        const dims = { cols: 20, rows: 20, gridType: 'square' as const };

        const d = createDraft(dims);

        d.floor.fill(3);

        const scene = draftToScene(d, ambient);

        expect(clipScene(scene, dims)).toBe(scene);
    });

    it('indexes cells row-major', () => {
        const d = createDraft({ cols: 5, rows: 4 });

        expect(cellAt(d, 2, 3)).toBe(17);
    });

    it('starts with no walls, openings or road', () => {
        const d = createDraft({ cols: 5, rows: 5 });

        expect(d.walls).toEqual({});
        expect(d.openings).toEqual({});
        expect(d.road.size).toBe(0);
    });

    it('carries walls and a door into a scene that clipScene keeps', () => {
        const dims = { cols: 10, rows: 10, gridType: 'square' as const };

        const d = createDraft(dims);

        d.walls['2:2:e'] = 'wood';
        d.walls['2:3:e'] = 'wood';
        d.openings['2:3:e'] = { kind: 'door', material: 'wood' };

        const scene = draftToScene(d, ambient);

        expect(scene.walls).toEqual(d.walls);
        expect(scene.openings).toEqual(d.openings);
        expect(clipScene(scene, dims)).toBe(scene);
    });
});
