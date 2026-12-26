// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMapNavigate } from '../useMapNavigate';

const push = vi.fn();

const replace = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push, replace }),
    usePathname: () => '/campaigns/c1/world',
}));

describe('useMapNavigate', () => {
    it('pushes the map url', () => {
        const { result } = renderHook(() => useMapNavigate('push'));

        result.current('m2');

        expect(push).toHaveBeenCalledWith('/campaigns/c1/world?map=m2');
    });

    it('replaces with the bare path for no map', () => {
        const { result } = renderHook(() => useMapNavigate('replace'));

        result.current(null);

        expect(replace).toHaveBeenCalledWith('/campaigns/c1/world');
    });
});
