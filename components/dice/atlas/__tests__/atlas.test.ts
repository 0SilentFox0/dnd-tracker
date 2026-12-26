// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { atlasKey, createAtlasCanvases, drawAtlas } from '../atlas';

import { CLASSIC_DICE_STYLE, DICE_PRESETS } from '@/lib/constants/media/dice-style';
import type { DiceStyle } from '@/types/media/dice-style';

const fills: string[] = [];

const calls: Record<string, number> = {};

const ctx = new Proxy(
    {} as Record<string, unknown>,
    {
        get(target, prop: string) {
            if (prop === 'fillStyle') return fills[fills.length - 1];

            if (prop === 'globalAlpha') return 1;

            if (prop === 'createImageData')
                return (w: number, h: number) => ({
                    data: new Uint8ClampedArray(w * h * 4),
                });

            if (prop === 'createLinearGradient' || prop === 'createRadialGradient')
                return () => ({ addColorStop: () => undefined });

            return (...args: unknown[]) => {
                calls[prop] = (calls[prop] ?? 0) + 1;

                return args;
            };
        },
        set(target, prop: string, value: unknown) {
            if (prop === 'fillStyle' && typeof value === 'string')
                fills.push(value);

            return true;
        },
    }
);

beforeEach(() => {
    fills.length = 0;
    Object.keys(calls).forEach((k) => delete calls[k]);
});

const canvases = (style: DiceStyle) => {
    const set = createAtlasCanvases(style);

    [set.albedo, set.bump, set.rough, set.emissive].forEach((c) => {
        if (c) vi.spyOn(c, 'getContext').mockReturnValue(ctx as never);
    });

    return set;
};

describe('atlas', () => {
    it('atlasKey differs for styles differing only in ink', () => {
        expect(atlasKey(20, false, false, CLASSIC_DICE_STYLE)).not.toBe(
            atlasKey(20, false, false, { ...CLASSIC_DICE_STYLE, ink: '#000000' })
        );
    });

    it('Classic d20: face colour first, white ink, no outline', () => {
        drawAtlas(canvases(CLASSIC_DICE_STYLE), {
            sides: 20,
            tens: false,
            units: false,
            style: CLASSIC_DICE_STYLE,
            image: null,
        });

        expect(fills[0]).toBe('#5a46c8');
        expect(fills).toContain('#ffffff');
        expect(calls.strokeText).toBeUndefined();
        expect(calls.drawImage).toBeUndefined();
        expect(calls.fillText).toBe(20);
    });

    it('with an image: one drawImage per face and outlined numbers', () => {
        const style = { ...CLASSIC_DICE_STYLE, imageUrl: 'u' };

        drawAtlas(canvases(style), {
            sides: 20,
            tens: false,
            units: false,
            style,
            image: {} as HTMLImageElement,
        });

        expect(calls.drawImage).toBe(20);
        expect(calls.strokeText).toBe(20);
    });

    it('obsidian gets bump and emissive maps, dark-ink bone gets no emissive', () => {
        const obsidian = { ...CLASSIC_DICE_STYLE, ...DICE_PRESETS.obsidian };

        const bone = { ...CLASSIC_DICE_STYLE, ...DICE_PRESETS.bone };

        expect(createAtlasCanvases(obsidian).emissive).not.toBeNull();
        expect(createAtlasCanvases(obsidian).bump).not.toBeNull();
        expect(createAtlasCanvases(bone).emissive).toBeNull();
        expect(createAtlasCanvases(CLASSIC_DICE_STYLE).bump).toBeNull();
        expect(createAtlasCanvases(DICE_PRESETS['dragon-gold'] && { ...CLASSIC_DICE_STYLE, ...DICE_PRESETS['dragon-gold'] }).rough).not.toBeNull();
    });

    it('draws a stone d20 atlas without throwing', () => {
        const style = { ...CLASSIC_DICE_STYLE, ...DICE_PRESETS.obsidian };

        expect(() =>
            drawAtlas(canvases(style), {
                sides: 20,
                tens: false,
                units: false,
                style,
                image: null,
            })
        ).not.toThrow();
        expect(calls.putImageData).toBe(1);
    });
});
