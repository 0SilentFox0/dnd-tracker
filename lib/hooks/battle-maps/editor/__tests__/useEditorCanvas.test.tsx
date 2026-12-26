// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useEditorCanvas } from '../useEditorCanvas';

import { emptyScene } from '@/lib/utils/battle/map-art';
import type { MapArtScene } from '@/types/maps/battle-map';

type Input = Parameters<typeof useEditorCanvas>[0];

const mapStroke = () => {};

const tileStroke = () => {};

const artStroke = () => {};

const lights = { selectedId: null };

const stamps = { asset: null };

const mapEdges = { existing: new Set(['0:0:e']), onCommit: () => {} };

const artEdges = { existing: new Set(['1:1:e']), onCommit: () => {} };

const scene: MapArtScene = {
    ...emptyScene(),
    walls: { '2:2:e': 'stone' },
    openings: { '2:2:e': { kind: 'door', material: 'wood' } },
};

const canvas = ({
    panel = 'cells',
    mapTool = null,
    artTool = null,
    artScene = null,
    generated = null,
    background = null,
}: {
    panel?: string;
    mapTool?: string | null;
    artTool?: string | null;
    artScene?: MapArtScene | null;
    generated?: { scene: MapArtScene; revision: number } | null;
    background?: string | null;
}) =>
    renderHook(() =>
        useEditorCanvas({
            mapId: 'm1',
            draft: {
                editor: {
                    state: { map: { cols: 8, rows: 8, opacity: 1, background, walls: ['0:0:e'] }, tool: mapTool },
                    actions: { onStroke: mapStroke },
                    edgeEditing: mapEdges,
                },
            },
            workspace: {
                panel,
                paintingTiles: panel === 'objects',
                tileEditor: { onStroke: tileStroke, version: 1, chunks: {} },
            },
            art: { tool: artTool, scene: artScene, revision: 3, lights, stamps, onCellStroke: artStroke, edgeEditing: artEdges },
            generator: { preview: generated },
        } as unknown as Input)
    ).result.current;

describe('useEditorCanvas: strokes', () => {
    it.each([
        ['cells', 'blocked', null, mapStroke, true],
        ['cells', null, null, mapStroke, false],
        ['cells', 'edge-wall', null, mapStroke, false],
        ['objects', null, null, tileStroke, true],
        ['art', null, 'floor', artStroke, true],
        ['art', null, 'wall', mapStroke, false],
        ['art', null, 'stamp', mapStroke, false],
        ['cells', null, 'floor', mapStroke, false],
    ])('%s panel, map tool %s, art tool %s', (panel, mapTool, artTool, onStroke, painting) => {
        const { actions, editing } = canvas({ panel, mapTool, artTool, artScene: scene });

        expect(actions.onStroke).toBe(onStroke);
        expect(editing.strokeTool).toBe(painting);
        expect(editing.clickableBlocked).toBe(painting);
    });

    it.each([
        ['edges', mapEdges],
        ['art', artEdges],
        ['cells', null],
    ])('edges of the %s panel', (panel, edges) => {
        expect(canvas({ panel }).editing.edges).toBe(edges);
    });
});

describe('useEditorCanvas: picture', () => {
    it('art hides the photo and the walls of the map and brings its own doors', () => {
        const { map } = canvas({ artScene: scene, background: '/a.jpg' });

        expect(map).toMatchObject({ background: null, walls: [], bars: [] });
        expect(Object.keys(map.doors ?? {})).toEqual(['2:2:e']);
    });

    it('tiles are painted without the photo', () => {
        expect(canvas({ panel: 'objects', background: '/a.jpg' }).map.background).toBeNull();
    });

    it('only the active art tool brings its handles', () => {
        expect(canvas({ panel: 'art', artTool: 'light', artScene: scene }).editing.art).toEqual({
            mapId: 'm1',
            scene,
            revision: 3,
            lights,
        });
        expect(canvas({ panel: 'art', artTool: 'stamp-select', artScene: scene }).editing.art).toEqual({
            mapId: 'm1',
            scene,
            revision: 3,
            stamps: { mode: 'stamp-select', api: stamps },
        });
        expect(canvas({ panel: 'cells', artTool: 'light', artScene: scene }).editing.art).not.toHaveProperty('lights');
        expect(canvas({}).editing.art).toBeNull();
    });

    it('a generated scene replaces the own one until it is accepted', () => {
        const generated = { scene: emptyScene(), revision: 2 };

        const { map, editing } = canvas({ panel: 'art', artTool: 'light', artScene: scene, generated });

        expect(editing.art).toEqual({ mapId: 'm1', scene: generated.scene, revision: 5 });
        expect(map.doors).toEqual({});
    });
});
