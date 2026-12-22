// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useReaderPrefs } from '@/lib/hooks/scenario';

afterEach(() => {
    act(() => {
        localStorage.clear();
        window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    vi.restoreAllMocks();
});

describe('useReaderPrefs', () => {
    it('defaults to M with notes shown', () => {
        const { result } = renderHook(() => useReaderPrefs());

        expect(result.current.size).toBe('M');
        expect(result.current.notes).toBe(true);
    });

    it('persists size and notes across mounts', () => {
        const { result } = renderHook(() => useReaderPrefs());

        act(() => result.current.setSize('XL'));
        act(() => result.current.setNotes(false));

        const again = renderHook(() => useReaderPrefs());

        expect(again.result.current.size).toBe('XL');
        expect(again.result.current.notes).toBe(false);
    });

    it('falls back to defaults on garbage in storage', () => {
        localStorage.setItem('scenario-reader-prefs', '{"size":"huge"');
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', { key: null }));
        });

        const { result } = renderHook(() => useReaderPrefs());

        expect(result.current).toMatchObject({ size: 'M', notes: true });
    });

    it('falls back to defaults when localStorage throws', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('denied');
        });
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', { key: null }));
        });

        const { result } = renderHook(() => useReaderPrefs());

        expect(result.current).toMatchObject({ size: 'M', notes: true });
    });
});
