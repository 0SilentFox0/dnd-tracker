// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const signUp = vi.hoisted(() => vi.fn());

const resend = vi.hoisted(() => vi.fn());

const replace = vi.hoisted(() => vi.fn());

const signInWithPassword = vi.hoisted(() => vi.fn());

const getUser = vi.hoisted(() => vi.fn());

const routerReplace = vi.hoisted(() => vi.fn());

let search = 'next=%2Fjoin%2FAB3K9Z';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: routerReplace, refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(search),
}));
vi.mock('@/lib/supabase/client', () => ({
    createClient: () => ({
        auth: { signUp, resend, signInWithPassword, getUser },
    }),
}));
vi.mock('@/lib/api/locale', () => ({ localeApi: { get: async () => null } }));

import {
    useEmailSignIn,
    useEmailSignUp,
    useRedirectIfSignedIn,
    useResendConfirmation,
} from '../useEmailAuth';

const values = { displayName: 'A', email: 'a@b.c', password: 'password1' };

beforeEach(() => {
    vi.clearAllMocks();
    search = 'next=%2Fjoin%2FAB3K9Z';
    vi.spyOn(window.location, 'replace').mockImplementation(replace);
});

// a client navigation would keep the auth page's security policy (see lib/security/csp.ts)
const expectFullLoad = (path: string) => {
    expect(replace).toHaveBeenCalledWith(path);
    expect(routerReplace).not.toHaveBeenCalled();
};

describe('leaving the auth screens', () => {
    it.each([
        ['next=%2Fjoin%2FAB3K9Z', '/join/AB3K9Z'],
        ['next=%2F%2Fevil.example', '/campaigns'],
        ['next=%2F..%2F%2Fevil.example', '/campaigns'],
    ])('sign-in with %s loads %s', async (query, path) => {
        search = query;
        signInWithPassword.mockResolvedValue({ error: null });

        const { result } = renderHook(() => useEmailSignIn());

        await act(() => result.current.signIn(values as never));

        expectFullLoad(path);
    });

    it('stays on a refused sign-in', async () => {
        signInWithPassword.mockResolvedValue({ error: { message: 'no' } });

        const { result } = renderHook(() => useEmailSignIn());

        await act(() => result.current.signIn(values as never));

        expect(replace).not.toHaveBeenCalled();
    });

    it('a signed-in visitor is sent on', async () => {
        getUser.mockResolvedValue({ data: { user: { id: 'u' } } });

        renderHook(() => useRedirectIfSignedIn());

        await act(async () => {});

        expectFullLoad('/join/AB3K9Z');
    });
});

describe('useEmailSignUp', () => {
    it('puts next into emailRedirectTo', async () => {
        signUp.mockResolvedValue({ data: { session: null }, error: null });

        const { result } = renderHook(() => useEmailSignUp());

        await act(() => result.current.signUp(values as never));

        const url = new URL(signUp.mock.calls[0][0].options.emailRedirectTo);

        expect(url.searchParams.get('next')).toBe('/join/AB3K9Z');
    });

    it('immediate session goes to next', async () => {
        signUp.mockResolvedValue({ data: { session: {} }, error: null });

        const { result } = renderHook(() => useEmailSignUp());

        await act(() => result.current.signUp(values as never));

        expectFullLoad('/join/AB3K9Z');
    });

    it('falls back to /campaigns without next', async () => {
        search = '';
        signUp.mockResolvedValue({ data: { session: {} }, error: null });

        const { result } = renderHook(() => useEmailSignUp());

        await act(() => result.current.signUp(values as never));

        expect(replace).toHaveBeenCalledWith('/campaigns');
    });
});

describe('useResendConfirmation', () => {
    const sentTo = async () => {
        resend.mockResolvedValue({ error: null });

        const { result } = renderHook(() => useResendConfirmation());

        await act(() => result.current.resend('a@b.c'));

        return new URL(resend.mock.calls[0][0].options.emailRedirectTo);
    };

    it('keeps the page the user came for', async () => {
        expect((await sentTo()).searchParams.get('next')).toBe('/join/AB3K9Z');
    });

    it('sends no next to the default page and drops a foreign one', async () => {
        search = 'next=%2F%2Fevil.example';

        expect((await sentTo()).searchParams.get('next')).toBeNull();
    });
});
