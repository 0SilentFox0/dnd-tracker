import { describe, expect, it, vi } from 'vitest';

import { openingEditing, wallEditing } from '../edge-editing';

import { emptyScene } from '@/lib/utils/battle/map-art';
import type { MapArtScene } from '@/types/maps/battle-map';

const scene: MapArtScene = {
    ...emptyScene(),
    walls: { '1:1:e': 'stone', '2:2:s': 'stone' },
    openings: { '2:2:s': { kind: 'door', material: 'wood' } },
};

const door = { kind: 'door', material: 'iron', locked: true } as const;

describe('wallEditing', () => {
    it('draws and removes in one commit, a removed wall drops its opening', () => {
        const commit = vi.fn();

        wallEditing(scene, { erase: false, material: 'wood', commit }).onCommit(['3:3:e'], ['2:2:s']);

        expect(commit).toHaveBeenCalledExactlyOnceWith({
            ...scene,
            walls: { '1:1:e': 'stone', '3:3:e': 'wood' },
            openings: {},
        });
    });

    it('the eraser never adds walls', () => {
        const commit = vi.fn();

        const editing = wallEditing(scene, { erase: true, material: 'wood', commit });

        editing.onCommit(['3:3:e'], []);

        expect(editing.erase).toBe(true);
        expect(commit.mock.calls[0][0].walls).toEqual(scene.walls);
    });
});

describe('openingEditing', () => {
    it('puts openings into walls only and says so about the rest', () => {
        const commit = vi.fn();

        const setNotice = vi.fn();

        const editing = openingEditing(scene, { opening: door, commit, setNotice });

        editing.onCommit(['1:1:e', '9:9:e'], []);

        expect(setNotice).toHaveBeenCalledOnce();
        expect(commit.mock.calls[0][0].openings).toEqual({ ...scene.openings, '1:1:e': door });

        editing.onCommit(['9:9:e'], []);
        expect(commit).toHaveBeenCalledOnce();
    });

    it('only a door can be locked', () => {
        const commit = vi.fn();

        openingEditing(scene, { opening: { ...door, kind: 'window' }, commit, setNotice: vi.fn() }).onCommit(['1:1:e'], []);

        expect(commit.mock.calls[0][0].openings['1:1:e']).toEqual({ kind: 'window', material: 'iron' });
    });
});
