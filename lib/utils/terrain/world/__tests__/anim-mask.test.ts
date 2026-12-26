import { describe, expect, it } from 'vitest';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { decodeMaskPng, encodeMaskPng } from '@/lib/utils/canvas/terrain/bake/png';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { animFormatOf, worldAnimMaskPixels } from '@/lib/utils/terrain/world/anim-mask';

describe('worldAnimMaskPixels', () => {
    const set = createMaskSet(1024, 683, 3);

    const land = worldSlot('land');

    const hell = worldSlot('hell');

    for (let i = 0; i < 1024 * 683; i++) {
        set.data[land.mask][i * 4 + land.channel] = 255;
        set.data[hell.mask][i * 4 + hell.channel] = 255;
    }

    it('downsamples to 512 and packs channels', () => {
        const { w, h, rgba } = worldAnimMaskPixels(set, 'color');

        const c = ((h / 3 >> 1) * w + (w >> 1)) * 4;

        expect([w, h]).toEqual([512, 1026]);
        expect(rgba[c]).toBeGreaterThan(250);
        expect(rgba[c + 1]).toBe(0);
        expect(rgba[c + 2]).toBe(255);
        expect(rgba[3]).toBe(240);
        expect(worldAnimMaskPixels(set, 'ink').rgba[3]).toBe(140);
    });

    it('packs necrotic into B and 255 - glowmoss into A of the third section; old masks read as zero', () => {
        const one = createMaskSet(16, 16, 7);

        const necro = worldSlot('necrotic');

        const moss = worldSlot('glowmoss');

        for (let i = 0; i < 256; i++) {
            one.data[necro.mask][i * 4 + necro.channel] = 255;
            one.data[moss.mask][i * 4 + moss.channel] = 255;
        }

        const { w, h, rgba } = worldAnimMaskPixels(one, 'color', 1, undefined, true, 'bright');

        const o = w * (h / 3) * 8;

        expect([rgba[o + 2], rgba[o + 3]]).toEqual([255, 0]);

        const plain = worldAnimMaskPixels(createMaskSet(16, 16, 7), 'color', 1, undefined, true, 'bright');

        expect([plain.rgba[o + 2], plain.rgba[o + 3]]).toEqual([0, 255]);
    });

    it('recognises the format marker', () => {
        const of = (a: number) => animFormatOf(Uint8ClampedArray.from([0, 0, 0, a]));

        const w = { kind: 'world', worldScale: 1, painted: false, tone: 'inkarnate', weather: false };

        expect(of(240)).toEqual({ ...w, style: 'color', fx2: true, calm: true });
        expect(of(140)).toEqual({ ...w, style: 'ink', fx2: true, calm: true });
        expect(of(244)).toEqual({ ...w, style: 'color', fx2: true, calm: true, painted: true });
        expect(of(247)).toEqual({ ...w, style: 'color', fx2: true, calm: true, painted: true, worldScale: 4 });
        expect(of(220)).toEqual({ ...w, style: 'color', fx2: true, calm: false });
        expect(of(120)).toEqual({ ...w, style: 'ink', fx2: true, calm: false });
        expect(of(200)).toEqual({ ...w, style: 'color', fx2: false, calm: false });
        expect(of(100)).toEqual({ ...w, style: 'ink', fx2: false, calm: false });
        expect(of(203)).toEqual({ ...w, style: 'color', worldScale: 4, fx2: false, calm: false });
        expect(of(224).kind).toBe('legacy');
        expect(of(248).kind).toBe('legacy');
        expect(of(255).kind).toBe('legacy');
        expect(of(0).kind).toBe('legacy');
        expect(of(204).kind).toBe('legacy');
        expect(of(104).kind).toBe('legacy');
        expect(of(124).kind).toBe('legacy');
    });

    it('round-trips the world scale through the marker', () => {
        for (const style of ['color', 'ink'] as const) {
            for (const worldScale of [1, 2, 3, 4] as const) {
                const { rgba } = worldAnimMaskPixels(createMaskSet(64, 64, 3), style, worldScale);

                expect(animFormatOf(rgba)).toEqual({ kind: 'world', style, worldScale, fx2: true, calm: true, painted: false, tone: 'inkarnate', weather: false });
            }
        }

        expect(worldAnimMaskPixels(createMaskSet(64, 64, 3), 'color', 3).rgba[3]).toBe(242);
        expect(worldAnimMaskPixels(createMaskSet(64, 64, 3), 'ink', 4).rgba[3]).toBe(143);
    });

    it('marks the painted look and carries deep or ice water as calm in the third section', () => {
        const one = createMaskSet(16, 16, 7);

        const ice = worldSlot('ice');

        for (let i = 0; i < 256; i++) one.data[ice.mask][i * 4 + ice.channel] = 255;

        const { w, h, rgba } = worldAnimMaskPixels(one, 'color', 2, undefined, true);

        expect(animFormatOf(rgba)).toMatchObject({ painted: true, worldScale: 2, calm: true });
        expect(rgba[w * (h / 3) * 8]).toBe(255);
        expect(rgba[w * (h / 3) * 4]).toBe(0);
    });

    it('encodes the bright tone in G of the third section only, leaving A and old formats alone', () => {
        const one = createMaskSet(16, 16, 7);

        const bright = worldAnimMaskPixels(one, 'color', 2, undefined, true, 'bright');

        const plain = worldAnimMaskPixels(one, 'color', 2, undefined, true);

        const third = (bright.w * bright.h * 4 * 2) / 3;

        expect(bright.rgba[third + 1]).toBe(255);
        expect(plain.rgba[third + 1]).toBe(0);
        expect(bright.rgba[3]).toBe(plain.rgba[3]);
        expect(animFormatOf(bright.rgba)).toMatchObject({ painted: true, worldScale: 2, calm: true, tone: 'bright' });
        expect(animFormatOf(plain.rgba).tone).toBe('inkarnate');
        expect(animFormatOf(Uint8ClampedArray.from([0, 0, 0, 220])).tone).toBe('inkarnate');
        expect(animFormatOf(Uint8ClampedArray.from([0, 0, 0, 255])).tone).toBe('inkarnate');
    });

    it('adds a desert and snow section for bright maps that have them; older masks read as no weather', () => {
        const set = createMaskSet(16, 16, 7);

        const { mask, channel } = worldSlot('snow');

        for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) set.data[mask][(y * 16 + x) * 4 + channel] = 255;

        const wx = worldAnimMaskPixels(set, 'color', 1, undefined, true, 'bright');

        expect(wx.h).toBe(16 * 4);
        expect(animFormatOf(wx.rgba)).toMatchObject({ tone: 'bright', weather: true, calm: true });
        expect(wx.rgba[16 * 16 * 4 * 3 + (8 * 16 + 8) * 4 + 1]).toBe(255);
        expect(worldAnimMaskPixels(createMaskSet(16, 16, 7), 'color', 1, undefined, true, 'bright').h).toBe(48);
        expect(animFormatOf(worldAnimMaskPixels(createMaskSet(16, 16, 7), 'color', 1, undefined, true, 'bright').rgba).weather).toBe(false);
    });

    it('skips the weather section when desert and snow cover almost nothing', () => {
        const set = createMaskSet(64, 64, 7);

        const { mask, channel } = worldSlot('snow');

        set.data[mask][(8 * 64 + 8) * 4 + channel] = 255;

        const out = worldAnimMaskPixels(set, 'color', 1, undefined, true, 'inkarnate');

        expect(out.h).toBe(64 * 3);
        expect(animFormatOf(out.rgba).weather).toBe(false);
    });

    it('adds the weather section to muted maps too and reads it back as inkarnate', () => {
        const set = createMaskSet(16, 16, 7);

        const { mask, channel } = worldSlot('desert');

        for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) set.data[mask][(y * 16 + x) * 4 + channel] = 255;

        const wx = worldAnimMaskPixels(set, 'color', 1, undefined, true, 'inkarnate');

        expect(wx.h).toBe(16 * 4);
        expect(animFormatOf(wx.rgba)).toMatchObject({ tone: 'inkarnate', weather: true, painted: true });
        expect(worldAnimMaskPixels(createMaskSet(16, 16, 7), 'color', 1, undefined, true, 'inkarnate').h).toBe(48);
    });

    it('works on small masks', () => {
        const { w, h, rgba } = worldAnimMaskPixels(createMaskSet(192, 128, 3), 'color');

        expect([w, h]).toEqual([192, 384]);
        expect(rgba[0]).toBe(0);
    });

    it('carries fog, storm, sandstorm and arcane in the bottom half and keeps each half within 512 px', () => {
        const big = createMaskSet(1024, 683, 7);

        for (const [c, v] of [['fog', 255], ['storm', 128], ['sandstorm', 64], ['arcane', 0]] as const) {
            const s = worldSlot(c);

            for (let i = 0; i < 1024 * 683; i++) big.data[s.mask][i * 4 + s.channel] = v;
        }

        const { w, h, rgba } = worldAnimMaskPixels(big, 'color');

        const o = (h / 3 * w + (w >> 1)) * 4;

        expect(Math.max(w, h / 3)).toBeLessThanOrEqual(512);
        expect(rgba.length).toBe(w * h * 4);
        expect([rgba[o], rgba[o + 1], rgba[o + 2], rgba[o + 3]]).toEqual([255, 128, 64, 0]);
    });

    it('survives the non-premultiplied PNG round trip with arcane 0 and fog 1', async () => {
        const one = createMaskSet(16, 16, 7);

        const f = worldSlot('fog');

        for (let i = 0; i < 256; i++) one.data[f.mask][i * 4 + f.channel] = 255;

        const { w, h, rgba } = worldAnimMaskPixels(one, 'ink', 3);

        const back = await decodeMaskPng(await encodeMaskPng(rgba, w, h));

        expect([back.w, back.h]).toEqual([16, 48]);
        expect([...back.data]).toEqual([...rgba]);
        expect(animFormatOf(back.data)).toEqual({ kind: 'world', style: 'ink', worldScale: 3, fx2: true, calm: true, painted: false, tone: 'inkarnate', weather: false });
        expect([back.data[16 * 16 * 4], back.data[16 * 16 * 4 + 3]]).toEqual([255, 0]);
    });
});
