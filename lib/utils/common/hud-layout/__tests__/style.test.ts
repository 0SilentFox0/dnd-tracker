import { describe, expect, it } from 'vitest';

import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { cleanPlace, styleIssue } from '@/lib/utils/common/hud-layout';

const { log, dock } = HUD_BLOCKS;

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
