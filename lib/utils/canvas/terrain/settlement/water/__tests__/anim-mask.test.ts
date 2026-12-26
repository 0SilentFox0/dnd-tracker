import { describe, expect, it } from 'vitest';

import { settlementAnimMaskPixels } from '@/lib/utils/canvas/terrain/settlement/water/anim-mask';
import { waterField } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { animFormatOf } from '@/lib/utils/terrain/world/anim-mask';
import type { Settlement, TerrainStyle } from '@/types/maps/terrain';

const village = (river: boolean): Settlement => generateSettlement({ seedKey: 'alpha', kind: 'village', w: 1400, h: 1000, wall: false, river, coast: false }).settlement;

const maskOf = (s: Settlement, style: TerrainStyle, top?: Parameters<typeof settlementAnimMaskPixels>[3]) => settlementAnimMaskPixels(s, style, waterField(s), top);

const sample = (m: { w: number; rgba: Uint8ClampedArray }, k: number, x: number, y: number) => m.rgba[(Math.floor(y * k) * m.w + Math.floor(x * k)) * 4];

describe('settlementAnimMaskPixels', () => {
    it('has no mask without water', () => {
        expect(maskOf({ ...village(false), ponds: [] }, 'color')).toBeNull();
    });

    it('stamps the format per style and keeps the long edge at 512', () => {
        const s = village(true);

        const color = maskOf(s, 'color')!;

        const ink = maskOf(s, 'ink')!;

        expect(Math.max(color.w, color.h)).toBe(512);
        expect(color.rgba[3]).toBe(150);
        expect(ink.rgba[3]).toBe(50);
        expect(animFormatOf(color.rgba)).toMatchObject({ kind: 'settlement', style: 'color', settlementLong: 1400 });
        expect(animFormatOf(ink.rgba)).toMatchObject({ kind: 'settlement', style: 'ink' });
    });

    it('clears the water under a bridge but not on the river beside it', () => {
        const s = village(true);

        const pts = s.river!.pts;

        const a = pts[Math.floor(pts.length / 2)];

        const inside = pts.filter((p) => p[0] > 5 && p[0] < s.w - 5 && p[1] > 5 && p[1] < s.h - 5);

        const far = inside.reduce((best, p) => (Math.hypot(p[0] - a[0], p[1] - a[1]) > Math.hypot(best[0] - a[0], best[1] - a[1]) ? p : best));

        const withBridge = { ...s, bridges: [{ id: 1, x: a[0], y: a[1], a: 0, w: 12, l: 30 }] };

        const m = maskOf(withBridge, 'color')!;

        const k = m.w / s.w;

        expect(sample(m, k, a[0], a[1])).toBe(0);
        expect(sample(m, k, far[0], far[1])).toBeGreaterThan(200);
    });

    it('codes the settlement size into the format', () => {
        const big = generateSettlement({ seedKey: 'alpha', kind: 'city', w: 2000, h: 1430, wall: false, river: true, coast: false }).settlement;

        expect(animFormatOf(maskOf(big, 'color')!.rgba).settlementLong).toBe(2000);
    });
});

describe('animFormatOf', () => {
    const px = (a: number) => new Uint8ClampedArray([0, 0, 0, a]);

    it('keeps the world and legacy formats', () => {
        expect(animFormatOf(px(240)).kind).toBe('world');
        expect(animFormatOf(px(100)).kind).toBe('world');
        expect(animFormatOf(px(255)).kind).toBe('legacy');
    });

    it('reads 150 and 50 as settlement', () => {
        expect(animFormatOf(px(150))).toMatchObject({ kind: 'settlement', style: 'color' });
        expect(animFormatOf(px(50))).toMatchObject({ kind: 'settlement', style: 'ink' });
    });

    it('clears the water where the top layer paints over it', () => {
        const s = village(true);

        const a = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

        const open = maskOf(s, 'color')!;

        const k = open.w / s.w;

        expect(sample(open, k, a[0], a[1])).toBeGreaterThan(200);

        const data = new Uint8Array(open.w * open.h).fill(255);

        const covered = maskOf(s, 'color', { w: open.w, h: open.h, data })!;

        expect(sample(covered, k, a[0], a[1])).toBe(0);
    });
});
