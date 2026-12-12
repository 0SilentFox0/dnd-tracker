import { describe, expect, it, vi } from 'vitest';

import type { ArtCtx, PaintEnv } from '../assets';
import { paintLight } from '../paint-light';

import { emptyScene } from '@/lib/utils/battle/map-art/scene';

function env() {
    const gradient = { addColorStop: vi.fn() };

    const ctx = {
        save: vi.fn(),
        restore: vi.fn(),
        fillRect: vi.fn(),
        drawImage: vi.fn(),
        createRadialGradient: vi.fn(() => gradient),
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        fillStyle: '',
    };

    const layerCtx = { ...ctx, fillRect: vi.fn(), createRadialGradient: vi.fn(() => gradient) };

    const createLayer = vi.fn(() => ({ ctx: layerCtx as unknown as ArtCtx, canvas: {} as CanvasImageSource }));

    const scene = {
        ...emptyScene(),
        ambient: { tint: '#223344', darkness: 0.5 },
        lights: [{ id: 'l', x: 100, y: 100, radius: 200, color: '#ffaa00', intensity: 1 }],
    };

    const value = {
        ctx: ctx as unknown as ArtCtx,
        scene,
        k: 1,
        createLayer,
    } as unknown as PaintEnv;

    return { ctx, createLayer, value };
}

const area = { x: 0, y: 0, width: 400, height: 400 };

describe('paintLight', () => {
    it('paints tint, darkness layer and glow by default', () => {
        const { ctx, createLayer, value } = env();

        paintLight(value, area);

        expect(createLayer).toHaveBeenCalled();
        expect(ctx.drawImage).toHaveBeenCalled();
        expect(ctx.createRadialGradient).toHaveBeenCalled();
    });

    it('with tintOnly keeps the tint and skips darkness and glow', () => {
        const { ctx, createLayer, value } = env();

        paintLight(value, area, { tintOnly: true });

        expect(ctx.fillRect).toHaveBeenCalledTimes(1);
        expect(createLayer).not.toHaveBeenCalled();
        expect(ctx.drawImage).not.toHaveBeenCalled();
        expect(ctx.createRadialGradient).not.toHaveBeenCalled();
    });
});
