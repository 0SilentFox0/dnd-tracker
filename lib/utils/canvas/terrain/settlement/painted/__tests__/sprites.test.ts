import { describe, expect, it } from 'vitest';

import { createSettlementSprites, SPRITE_FOR } from '../sprites';

import { mockCtx } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';

const img = (name: string) => ({ name, width: 100, height: 200 }) as unknown as CanvasImageSource;

const catalog = { 'st-tree-pine': { variants: ['a.webp', 'b.webp'] }, 'st-tree-birch': { variants: ['c.webp'] } };

const images = new Map<string, CanvasImageSource>([['a.webp', img('a')], ['b.webp', img('b')]]);

const at = { x: 10, y: 20, sizeSu: 20, id: 4, tint: [255, 255, 255] as [number, number, number] };

describe('settlement sprites', () => {
    it('maps species and boats to st-* categories', () => {
        expect(SPRITE_FOR.tree.pine).toBe('st-tree-pine');
        expect(SPRITE_FOR.boat({ ship: true } as never)).toBe('st-ship');
        expect(SPRITE_FOR.boat({ sail: true } as never)).toBe('st-sailboat');
        expect(SPRITE_FOR.boat({} as never)).toBe('st-boat');
    });

    it('reports a category without a loaded image as missing so the painter falls back', () => {
        const sprites = createSettlementSprites(images, catalog);

        expect(sprites.has('st-tree-pine')).toBe(true);
        expect(sprites.has('st-tree-birch')).toBe(false);
        expect(sprites.has('st-nothing')).toBe(false);
    });

    it('picks a stable variant per id and a different one for the neighbour', () => {
        const sprites = createSettlementSprites(images, catalog);

        const draw = (id: number) => {
            const rec = mockCtx();

            sprites.draw(rec.ctx, 'st-tree-pine', { ...at, id });

            return (rec.calls.find((c) => c.name === 'drawImage')!.args[0] as { name: string }).name;
        };

        expect(draw(4)).toBe(draw(4));
        expect(draw(4)).not.toBe(draw(5));
    });

    it('mirrors a boat that points left and leaves one that points right', () => {
        const sprites = createSettlementSprites(images, catalog);

        const flips = (a: number) => {
            const rec = mockCtx();

            sprites.draw(rec.ctx, 'st-tree-pine', { ...at, a });

            return rec.calls.some((c) => c.name === 'scale' && c.args[0] === -1);
        };

        expect(flips(Math.PI)).toBe(true);
        expect(flips(0)).toBe(false);
    });
});
