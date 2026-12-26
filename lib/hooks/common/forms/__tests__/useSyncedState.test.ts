// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSyncedState } from '../useSyncedState';

describe('useSyncedState', () => {
    it('keeps local edits while the source is unchanged', () => {
        const { result } = renderHook(() => useSyncedState('a'));

        act(() => result.current[1]('draft'));

        expect(result.current[0]).toBe('draft');
    });

    it('adopts a changed source over a stale local edit', () => {
        const { result, rerender } = renderHook(
            ({ source }) => useSyncedState(source),
            { initialProps: { source: 'a' } }
        );

        act(() => result.current[1]('draft'));
        rerender({ source: 'remote' });

        expect(result.current[0]).toBe('remote');
    });
});
