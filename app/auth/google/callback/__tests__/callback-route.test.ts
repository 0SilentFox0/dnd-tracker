import { beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithIdToken = vi.hoisted(() => vi.fn());

const finishSignIn = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { signInWithIdToken } }),
}));
vi.mock('@/lib/server/auth/post-sign-in', () => ({ finishSignIn }));

import { GET as start } from '../../route';
import { GET } from '../route';

import { encodeFlow } from '@/lib/server/auth/google-oauth';

const flow = { state: 's1', nonce: 'n1', next: '/campaigns/abc' };

const cookie = `g_oauth=${encodeFlow(flow)}`;

const call = async (query: string, headers: Record<string, string> = { cookie }) => {
    const res = await GET(
        new Request(`http://app.test/auth/google/callback${query}`, { headers })
    );

    const location = new URL(res.headers.get('location') ?? '');

    return { res, to: location.pathname + location.search };
};

const fetchMock = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('GOOGLE_CLIENT_ID', 'cid');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'sec');
    fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({ id_token: 'idt' }),
    });
    signInWithIdToken.mockResolvedValue({
        data: { user: { id: 'u1' } },
        error: null,
    });
});

describe('GET /auth/google/callback', () => {
    it('signs in with the raw nonce, finishes the user and redirects to next', async () => {
        const { res, to } = await call('?code=c1&state=s1');

        expect(to).toBe('/campaigns/abc');
        expect(signInWithIdToken).toHaveBeenCalledWith({
            provider: 'google',
            token: 'idt',
            nonce: 'n1',
        });
        expect(finishSignIn).toHaveBeenCalledWith(
            { id: 'u1' },
            expect.any(Request),
            res
        );
        expect(res.headers.get('set-cookie')).toContain('g_oauth=;');
    });

    it('rejects a state mismatch without exchanging the code', async () => {
        expect((await call('?code=c1&state=bad')).to).toBe(
            '/sign-in?error=exchange_failed'
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects a missing flow cookie', async () => {
        expect((await call('?code=c1&state=s1', {})).to).toBe(
            '/sign-in?error=exchange_failed'
        );
        expect(signInWithIdToken).not.toHaveBeenCalled();
    });

    it('maps the user cancelling to access_denied', async () => {
        expect((await call('?error=access_denied&state=s1')).to).toBe(
            '/sign-in?error=access_denied'
        );
    });

    it('fails when the code exchange fails', async () => {
        fetchMock.mockResolvedValue({ ok: false });

        expect((await call('?code=c1&state=s1')).to).toBe(
            '/sign-in?error=exchange_failed'
        );
        expect(signInWithIdToken).not.toHaveBeenCalled();
    });

    it('fails when Supabase rejects the token', async () => {
        signInWithIdToken.mockResolvedValue({
            data: { user: null },
            error: { code: 'bad_jwt' },
        });

        expect((await call('?code=c1&state=s1')).to).toBe(
            '/sign-in?error=bad_jwt'
        );
        expect(finishSignIn).not.toHaveBeenCalled();
    });

    it('fails without a code', async () => {
        expect((await call('?state=s1')).to).toBe('/sign-in?error=no_code');
    });

    it('fails when Google is not configured', async () => {
        vi.stubEnv('GOOGLE_CLIENT_SECRET', '');

        expect((await call('?code=c1&state=s1')).to).toBe(
            '/sign-in?error=provider_disabled'
        );
    });
});

describe('GET /auth/google', () => {
    it('sets the flow cookie and redirects to Google with a sanitised next', async () => {
        const res = await start(
            new Request('http://app.test/auth/google?next=//evil.test')
        );

        const target = new URL(res.headers.get('location') ?? '');

        expect(target.host).toBe('accounts.google.com');

        const setCookie = res.headers.get('set-cookie') ?? '';

        expect(setCookie).toContain('g_oauth=');
        expect(setCookie.toLowerCase()).toContain('httponly');
        expect(setCookie).toContain('Path=/auth/google');

        const state = target.searchParams.get('state');

        expect(
            Buffer.from(
                setCookie.split('g_oauth=')[1].split(';')[0],
                'base64url'
            ).toString()
        ).toContain(`"state":"${state}"`);
        expect(setCookie).not.toContain('evil.test');
    });

    it('redirects to sign-in when not configured', async () => {
        vi.stubEnv('GOOGLE_CLIENT_ID', '');

        const res = await start(new Request('http://app.test/auth/google'));

        expect(res.headers.get('location')).toBe(
            'http://app.test/sign-in?error=provider_disabled'
        );
    });
});
