// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { atlasKey, drawAtlas } from '../atlas';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';

const fills: string[] = [];

const ctx = {
    fillStyle: '' as string,
    strokeStyle: '',
    globalAlpha: 1,
    fillRect: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    drawImage: vi.fn(),
};

Object.defineProperty(ctx, 'fillStyle', {
    get: () => fills[fills.length - 1],
    set: (v: string) => {
        fills.push(v);
    },
});

beforeEach(() => {
    fills.length = 0;
    Object.values(ctx).forEach((f) => typeof f === 'function' && (f as ReturnType<typeof vi.fn>).mockClear());
});

const canvas = () => {
    const c = document.createElement('canvas');

    vi.spyOn(c, 'getContext').mockReturnValue(ctx as never);

    return c;
};

describe('atlas', () => {
    it('atlasKey differs for styles differing only in ink', () => {
        expect(atlasKey(20, false, false, CLASSIC_DICE_STYLE)).not.toBe(
            atlasKey(20, false, false, { ...CLASSIC_DICE_STYLE, ink: '#000000' })
        );
    });

    it('Classic d20: face colour first, white ink, no outline', () => {
        drawAtlas(canvas(), {
            sides: 20,
            tens: false,
            units: false,
            style: CLASSIC_DICE_STYLE,
            image: null,
        });

        expect(fills[0]).toBe('#5a46c8');
        expect(fills).toContain('#ffffff');
        expect(ctx.strokeText).not.toHaveBeenCalled();
        expect(ctx.drawImage).not.toHaveBeenCalled();
    });

    it('with an image: one drawImage per face and outlined numbers', () => {
        drawAtlas(canvas(), {
            sides: 20,
            tens: false,
            units: false,
            style: { ...CLASSIC_DICE_STYLE, imageUrl: 'u' },
            image: {} as HTMLImageElement,
        });

        expect(ctx.drawImage).toHaveBeenCalledTimes(20);
        expect(ctx.strokeText).toHaveBeenCalledTimes(20);
        expect(ctx.globalAlpha).toBe(1);
    });
});
