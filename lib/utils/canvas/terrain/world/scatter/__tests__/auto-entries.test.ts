import { describe, expect, it } from 'vitest';

import { autoStampEntries } from '../auto-entries';

import type { AutoStamp } from '@/lib/utils/terrain/world/stamps/auto-stamps';

/** Numbers of the pictures a category shows over many stamps. */
function shown(cat: string, style: 'color' | 'ink' = 'color'): string[] {
    const stamps = Array.from({ length: 60 }, (_, v) => ({ kind: 'tree', cat, v, x: v, y: 0, s: 1 }) as AutoStamp);

    const names = autoStampEntries(stamps, { w: 600, h: 400 }, style).map(({ name }) => name.split('/').at(-1)?.slice(0, 2) ?? '');

    return [...new Set(names)].sort();
}

// a worker has no page to look at the pictures, and it is the one that names them
describe('pictures of the automatic stamps, chosen without a page', () => {
    it('mountains are the warm ones, trees and hills the green ones', () => {
        expect(shown('mountain')).toEqual(['01', '03', '04', '05', '06', '08']);
        expect(shown('mountain-snow')).toEqual(['00', '06', '07', '08']);
        expect(shown('tree')).toEqual(['00', '01', '03', '05', '06', '07']);
        expect(shown('wm-hill')).toEqual(['00', '02']);
        expect(shown('mountain', 'ink')).toEqual(['00', '02', '03', '04', '05', '06', '08']);
    });

    it('a category of one tone shows all of its pictures', () => {
        expect(shown('pine').length).toBeGreaterThan(3);
    });
});
