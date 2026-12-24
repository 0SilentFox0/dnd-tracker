// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useOpenSections } from '../useOpenSections';

describe('useOpenSections', () => {
    it('starts with everything closed', () => {
        const { result } = renderHook(() => useOpenSections<'a' | 'b'>());

        expect(result.current.isOpen('a')).toBe(false);
        expect(result.current.isOpen('b')).toBe(false);
    });

    it('toggle opens and closes one section independently', () => {
        const { result } = renderHook(() => useOpenSections<'a' | 'b'>());

        act(() => result.current.toggle('a')());

        expect(result.current.isOpen('a')).toBe(true);
        expect(result.current.isOpen('b')).toBe(false);

        act(() => result.current.toggle('b')());
        act(() => result.current.toggle('a')());

        expect(result.current.isOpen('a')).toBe(false);
        expect(result.current.isOpen('b')).toBe(true);
    });

    it('close shuts a section and ignores one that is already closed', () => {
        const { result } = renderHook(() => useOpenSections<'a' | 'b'>());

        act(() => result.current.toggle('a')());
        act(() => result.current.close('a'));
        act(() => result.current.close('b'));

        expect(result.current.isOpen('a')).toBe(false);
        expect(result.current.isOpen('b')).toBe(false);
    });
});
