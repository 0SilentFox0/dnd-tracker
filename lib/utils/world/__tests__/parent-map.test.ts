import { describe, expect, it } from 'vitest';

import { parentMapOf } from '../parent-map';

import type { WorldMapSummary } from '@/types/campaign/world';

const m = (id: string, parentMapId: string | null): WorldMapSummary => ({
    id,
    name: id,
    parentMarkerId: null,
    parentMapId,
    imageUrl: '',
    width: 1,
    height: 1,
});

describe('parentMapOf', () => {
    it('finds the known parent of a nested map', () => {
        expect(parentMapOf(m('c', 'r'), [m('r', null), m('c', 'r')])?.id).toBe('r');
    });

    it('is undefined for a root map, an unknown parent or no map', () => {
        expect(parentMapOf(m('r', null), [m('r', null)])).toBeUndefined();
        expect(parentMapOf(m('c', 'hidden'), [m('c', 'hidden')])).toBeUndefined();
        expect(parentMapOf(null, [])).toBeUndefined();
    });
});
