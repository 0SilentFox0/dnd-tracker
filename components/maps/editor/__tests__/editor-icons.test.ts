import { describe, expect, it } from 'vitest';

import { panelsForMode } from '@/lib/hooks/battle-maps';

describe('panelsForMode', () => {
    it('map mode lists background, cells and edges without art', () => {
        expect(
            panelsForMode({ hex: false, artActive: false, mode: 'map' })
        ).toEqual(['background', 'cells', 'edges']);
        expect(
            panelsForMode({ hex: true, artActive: false, mode: 'map' })
        ).toEqual(['background', 'cells', 'edges']);
    });

    it('map mode keeps only cells once art is active', () => {
        expect(
            panelsForMode({ hex: false, artActive: true, mode: 'map' })
        ).toEqual(['cells']);
    });

    it('art mode is a single panel', () => {
        expect(
            panelsForMode({ hex: false, artActive: false, mode: 'art' })
        ).toEqual(['art']);
        expect(
            panelsForMode({ hex: true, artActive: true, mode: 'art' })
        ).toEqual(['art']);
    });

    it('objects mode is empty on hex', () => {
        expect(
            panelsForMode({ hex: false, artActive: true, mode: 'objects' })
        ).toEqual(['objects']);
        expect(
            panelsForMode({ hex: true, artActive: false, mode: 'objects' })
        ).toEqual([]);
    });
});
