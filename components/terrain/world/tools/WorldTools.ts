import { Brush, CloudSnow, Droplet, Sprout } from 'lucide-react';

import { createWorldPaintTool, type WorldToolBase } from './worldPaint';

import { GROUND_CHANNELS } from '@/lib/constants/terrain/world-channels';
import type { TerrainToolDef } from '@/lib/hooks/terrain';
import type { WorldPaintTarget } from '@/lib/utils/terrain/world/brush';

type State = WorldToolBase['state'];

const LAND_CLIP = { channel: 'land' } as const;

const SEA_CLIP = { channel: 'land', invert: true } as const;

export const createWorldShapeTool = (state: State): TerrainToolDef =>
    createWorldPaintTool({
        id: 'world-shape',
        icon: Brush,
        hotkey: 'B',
        group: 'terrain',
        labelKey: 'world.tools.shape',
        hintKey: 'world.hints.shape',
        state,
        targets: (s) => [{ channel: 'land', white: s.shape === 'land', alpha: 0.9 }],
        erasing: (s) => s.shape === 'sea',
        altState: (s) => ({ ...s, shape: s.shape === 'land' ? 'sea' : 'land' }),
    });

// Painting is clipped by raw land coverage, so strokes over the sea write nothing; erasing is unclipped.
export const createWorldGroundTool = (state: State): TerrainToolDef =>
    createWorldPaintTool({
        id: 'world-ground',
        icon: Sprout,
        hotkey: 'G',
        group: 'terrain',
        labelKey: 'world.tools.ground',
        hintKey: 'world.hints.ground',
        state,
        targets: (s): WorldPaintTarget[] =>
            s.ground === 'grass'
                ? GROUND_CHANNELS.map((channel) => ({ channel, white: false, alpha: s.density * 0.6 }))
                : [{ channel: s.ground, white: true, alpha: s.density * 0.6, clip: LAND_CLIP }],
        erasing: (s) => s.ground === 'grass',
        altState: (s) => ({ ...s, ground: 'grass' }),
    });

export const createWorldWaterTool = (state: State): TerrainToolDef =>
    createWorldPaintTool({
        id: 'world-water',
        icon: Droplet,
        hotkey: 'W',
        group: 'terrain',
        labelKey: 'world.tools.water',
        hintKey: 'world.hints.water',
        state,
        targets: (s) => [
            { channel: s.water, white: !s.waterErase, alpha: s.density * 0.6, ...(s.waterErase ? {} : { clip: SEA_CLIP }) },
        ],
        erasing: (s) => s.waterErase,
        altState: (s) => ({ ...s, waterErase: !s.waterErase }),
    });

export const createWorldFxTool = (state: State): TerrainToolDef =>
    createWorldPaintTool({
        id: 'world-fx',
        icon: CloudSnow,
        hotkey: 'F',
        group: 'atmosphere',
        labelKey: 'world.tools.weather',
        hintKey: 'world.hints.weather',
        state,
        targets: (s) => [{ channel: s.fx, white: !s.fxErase, alpha: s.density * 0.6 }],
        erasing: (s) => s.fxErase,
        altState: (s) => ({ ...s, fxErase: !s.fxErase }),
    });
