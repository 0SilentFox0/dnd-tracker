// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => vi.resetModules());

afterEach(() => localStorage.clear());

const load = async () => (await import('@/lib/hooks/battle/dm/useDmToolsMode')).useDmToolsMode;

describe('useDmToolsMode', () => {
    it('defaults to simple and persists across remount', async () => {
        const useDmToolsMode = await load();

        const first = renderHook(() => useDmToolsMode());

        expect(first.result.current.mode).toBe('simple');

        act(() => first.result.current.setMode('advanced'));
        first.unmount();

        expect(renderHook(() => useDmToolsMode()).result.current.mode).toBe(
            'advanced'
        );
        expect(localStorage.getItem('dm-tools-mode')).toBe('advanced');
    });

    it('falls back to simple on garbage', async () => {
        localStorage.setItem('dm-tools-mode', '{"x":1}');

        const useDmToolsMode = await load();

        expect(renderHook(() => useDmToolsMode()).result.current.mode).toBe(
            'simple'
        );
    });
});
