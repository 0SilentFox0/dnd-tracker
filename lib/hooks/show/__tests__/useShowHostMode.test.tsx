// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useShowHostMode } from '../useShowHostMode';

afterEach(() => {
    act(() => {
        window.localStorage.removeItem('show-host-mode');
        window.dispatchEvent(
            new StorageEvent('storage', { key: 'show-host-mode' })
        );
    });
});

describe('useShowHostMode', () => {
    it('defaults to host, toggles to clean and persists', () => {
        const { result } = renderHook(() => useShowHostMode());

        expect(result.current.mode).toBe('host');

        act(() => result.current.toggle());
        expect(result.current.mode).toBe('clean');
        expect(window.localStorage.getItem('show-host-mode')).toBe('clean');

        act(() => result.current.toggle());
        expect(result.current.mode).toBe('host');
    });

    it('reads garbage in storage as host', () => {
        const { result } = renderHook(() => useShowHostMode());

        act(() => {
            window.localStorage.setItem('show-host-mode', 'weird');
            window.dispatchEvent(
                new StorageEvent('storage', { key: 'show-host-mode' })
            );
        });
        expect(result.current.mode).toBe('host');
    });
});
