// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMapBackgroundPicker } from '../useMapBackgroundPicker';

vi.mock('../useBattleMaps', () => ({
    useBattleMaps: () => ({
        data: [
            { id: 'm1', name: 'Cave', thumb: 'https://x.test/a.webp' },
            { id: 'm2', name: 'Plain', thumb: null },
        ],
    }),
}));

describe('useMapBackgroundPicker', () => {
    it('lists only maps with a background', () => {
        const { result } = renderHook(() => useMapBackgroundPicker('c1'));

        expect(result.current.maps.map((m) => m.id)).toEqual(['m1']);
    });

    it('returns the background of the picked map without a fetch', () => {
        const { result } = renderHook(() => useMapBackgroundPicker('c1'));

        expect(result.current.pick('m1')).toBe('https://x.test/a.webp');
        expect(result.current.pick('m2')).toBeNull();
    });
});
