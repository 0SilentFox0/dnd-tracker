// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSessionLiveNotice } from '../use-session-live-notice';

const m = vi.hoisted(() => ({
    sessionId: null as string | null,
    onChange: undefined as ((e: unknown) => void) | undefined,
}));

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('../use-active-session', () => ({
    useActiveSession: () => ({
        data: { session: m.sessionId && { id: m.sessionId } },
    }),
}));
vi.mock('../use-session-changed-sync', () => ({
    useSessionChangedSync: (_: string, cb: (e: unknown) => void) => {
        m.onChange = cb;
    },
}));

const join = vi.fn();

const render = (canJoin: boolean) =>
    renderHook(() =>
        useSessionLiveNotice('c1', { canJoin, onJoin: join })
    );

let runs = 0;

// flag stores cache their value per key, so every test gets its own session
beforeEach(() => {
    m.sessionId = `s${++runs}`;
    window.sessionStorage.clear();
    window.localStorage.clear();
});

afterEach(cleanup);

describe('useSessionLiveNotice', () => {
    it('announces a started session once per window with a join action', () => {
        const first = render(true);

        expect(first.result.current.toasts).toHaveLength(1);

        act(() => first.result.current.toasts[0].action?.onClick());
        expect(join).toHaveBeenCalledOnce();

        first.unmount();

        const second = render(true);

        expect(second.result.current.toasts).toHaveLength(0);
    });

    it('has no join action when the call is unavailable', () => {
        const { result } = render(false);

        expect(result.current.toasts).toHaveLength(1);
        expect(result.current.toasts[0].action).toBeUndefined();
    });

    it('shows the live pill only without a call and until dismissed', () => {
        expect(render(true).result.current.live).toBe(false);

        const { result } = render(false);

        expect(result.current.live).toBe(true);

        act(() => result.current.dismiss());

        expect(result.current.live).toBe(false);
        expect(render(false).result.current.live).toBe(false);
    });

    it('toasts when the session ends', () => {
        const { result } = render(false);

        act(() => result.current.dismissToast(`started-${m.sessionId}`));
        act(() =>
            m.onChange?.({ campaignId: 'c1', sessionId: m.sessionId, active: false })
        );

        expect(result.current.toasts.map((t) => t.id)).toContain(`ended-${m.sessionId}`);
    });
});
