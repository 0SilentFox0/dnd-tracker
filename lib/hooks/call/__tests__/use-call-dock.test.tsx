// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useCallDockSlot, useCallDockTarget } from '../use-call-dock-slot';

afterEach(cleanup);

const el = () => document.createElement('div');

describe('call dock slots', () => {
    it('the last registered slot wins and pops on unmount', () => {
        const target = renderHook(() => useCallDockTarget());

        const a = renderHook(() => useCallDockSlot('page'));

        const b = renderHook(() => useCallDockSlot('battle'));

        const elA = el();

        const elB = el();

        act(() => a.result.current(elA));
        expect(target.result.current).toMatchObject({ el: elA, variant: 'page' });

        act(() => b.result.current(elB));
        expect(target.result.current).toMatchObject({ el: elB, variant: 'battle' });

        b.unmount();
        expect(target.result.current).toMatchObject({ el: elA, variant: 'page' });

        a.unmount();
        expect(target.result.current).toBeNull();
    });

    it('a none slot registers without an element', () => {
        const target = renderHook(() => useCallDockTarget());

        const page = renderHook(() => useCallDockSlot('page'));

        act(() => page.result.current(el()));

        const none = renderHook(() => useCallDockSlot('none'));

        expect(target.result.current).toEqual(
            expect.objectContaining({ el: null, variant: 'none' })
        );

        none.unmount();
        expect(target.result.current?.variant).toBe('page');
    });

    it('detaching the element removes the slot', () => {
        const target = renderHook(() => useCallDockTarget());

        const a = renderHook(() => useCallDockSlot('page'));

        act(() => a.result.current(el()));
        act(() => a.result.current(null));

        expect(target.result.current).toBeNull();
    });
});
