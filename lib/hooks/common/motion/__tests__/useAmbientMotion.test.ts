// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAmbientMotion } from '../useAmbientMotion';

let seen: (visible: boolean) => void = () => {};

function stubObserver() {
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
                seen = (isIntersecting) => cb([{ isIntersecting }]);
            }
            observe() {}
            disconnect() {}
        }
    );
}

describe('useAmbientMotion', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('stops while the element is off screen', () => {
        stubObserver();

        const el = document.createElement('canvas');

        const { result } = renderHook(() => useAmbientMotion(el));

        expect(result.current).toBe(true);

        act(() => seen(false));
        expect(result.current).toBe(false);

        act(() => seen(true));
        expect(result.current).toBe(true);
    });

    it('stays still under reduced motion', () => {
        stubObserver();
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query.includes('reduced-motion'),
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
        }));

        const el = document.createElement('canvas');

        const { result } = renderHook(() => useAmbientMotion(el));

        expect(result.current).toBe(false);
    });
});
