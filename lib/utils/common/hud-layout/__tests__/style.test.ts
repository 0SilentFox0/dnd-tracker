import { describe, expect, it } from 'vitest';

import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { cleanPlace, styleIssue } from '@/lib/utils/common/hud-layout';
import { resolveHud } from '@/lib/utils/common/hud-layout/resolve';

const { log, dock, hero, initiative } = HUD_BLOCKS;

describe('styleIssue', () => {
    it('refuses frame and background on a block that only scales', () => {
        expect(styleIssue(log, { frame: 'thin', bg: 40 })).toBe(false);
        expect(styleIssue(dock, { frame: 'thin' })).toBe(true);
        expect(styleIssue(dock, { bg: 40 })).toBe(true);
        expect(
            styleIssue(dock, { scale: 130, font: 'sans', text: 120 })
        ).toBe(false);
        expect(styleIssue(log, undefined)).toBe(false);
    });
});

describe('portrait size', () => {
    it('is read and kept only for a block with portraits', () => {
        for (const spec of [hero, initiative]) {
            expect(cleanPlace(spec, { s: { avatar: 150 } })).toEqual({
                s: { avatar: 150 },
            });
            expect(cleanPlace(spec, { s: { avatar: 100 } })).toEqual({});
            expect(cleanPlace(spec, { s: { avatar: 90 } })).toEqual({});
        }

        expect(cleanPlace(log, { s: { avatar: 150 } })).toEqual({});
        expect(styleIssue(log, { avatar: 150 })).toBe(true);
        expect(styleIssue(hero, { avatar: 80 })).toBe(false);
    });

    const at = (id: 'hero' | 'initiative', size: object, avatar?: 80 | 150) =>
        resolveHud(
            { blocks: HUD_BLOCKS, priority: [id] },
            { [id]: { ...HUD_BLOCKS[id].default, ...size, s: { avatar } } },
            'dm',
            { w: 1920, h: 1000 }
        )!.placed[id]!.cells;

    it('raises the minimum of the block, across the track in the initiative', () => {
        const small = { w: 2, h: 2 };

        expect(at('hero', small, 150).w).toBeGreaterThan(at('hero', small).w);

        const row = { w: 10, h: 2 };

        expect(at('initiative', row, 150).h).toBeGreaterThan(
            at('initiative', row).h
        );
        expect(at('initiative', row, 150).w).toBe(at('initiative', row).w);
        expect(at('initiative', row, 80)).toEqual(at('initiative', row));
    });
});

describe('cleanPlace', () => {
    it('drops bad fields and unknown keys', () => {
        expect(
            cleanPlace(log, {
                m: 41,
                p: -1,
                s: { bg: 30, frame: 'thin', color: 'red' },
                lock: 'yes',
                extra: 1,
            })
        ).toEqual({ s: { frame: 'thin' } });
    });

    it('does not keep defaults', () => {
        expect(
            cleanPlace(log, {
                m: [0, 0, 0, 0],
                p: 0,
                s: { bg: 100, scale: 100, font: 'book', text: 100 },
            })
        ).toEqual({});
        expect(cleanPlace(log, { m: 0 })).toEqual({});
    });

    it('keeps good values', () => {
        const place = {
            m: [1, 2, 3, 4],
            p: 32,
            s: { scale: 85, font: 'narrow', text: 90 },
            lock: true,
        };

        expect(cleanPlace(dock, place)).toEqual(place);
        expect(cleanPlace(log, { m: [8, 8, 8, 8] })).toEqual({ m: 8 });
    });
});
