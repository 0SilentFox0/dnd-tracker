import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    buildGoogleAuthUrl,
    decodeFlow,
    encodeFlow,
    exchangeGoogleCode,
    hashNonce,
    newGoogleFlow,
    stateMatches,
} from '../google-oauth';

afterEach(() => vi.unstubAllGlobals());

describe('buildGoogleAuthUrl', () => {
    it('sends the code-flow parameters with a hashed nonce', () => {
        const flow = newGoogleFlow('/campaigns');

        const url = new URL(
            buildGoogleAuthUrl('cid', 'https://app.test', flow)
        );

        const p = url.searchParams;

        expect(url.origin + url.pathname).toBe(
            'https://accounts.google.com/o/oauth2/v2/auth'
        );
        expect(p.get('client_id')).toBe('cid');
        expect(p.get('redirect_uri')).toBe(
            'https://app.test/auth/google/callback'
        );
        expect(p.get('response_type')).toBe('code');
        expect(p.get('scope')).toBe('openid email profile');
        expect(p.get('prompt')).toBe('select_account');
        expect(p.get('state')).toBe(flow.state);
        expect(p.get('nonce')).toBe(
            createHash('sha256').update(flow.nonce).digest('hex')
        );
        expect(p.get('nonce')).not.toBe(flow.nonce);
    });
});

describe('flow cookie', () => {
    it('round-trips', () => {
        const flow = newGoogleFlow('/x?y=1');

        expect(decodeFlow(encodeFlow(flow))).toEqual(flow);
    });

    it('rejects garbage and missing values', () => {
        expect(decodeFlow(undefined)).toBeNull();
        expect(decodeFlow('%%%')).toBeNull();
        expect(
            decodeFlow(Buffer.from('{"state":1}').toString('base64url'))
        ).toBeNull();
    });

    it('generates distinct state and nonce', () => {
        const a = newGoogleFlow('/');

        expect(a.state).not.toBe(a.nonce);
        expect(newGoogleFlow('/').state).not.toBe(a.state);
        expect(hashNonce('a')).toHaveLength(64);
    });
});

describe('stateMatches', () => {
    const flow = newGoogleFlow('/');

    it('accepts only the exact state', () => {
        expect(stateMatches(flow, flow.state)).toBe(true);
        expect(stateMatches(flow, 'other')).toBe(false);
        expect(stateMatches(flow, null)).toBe(false);
        expect(stateMatches(null, flow.state)).toBe(false);
    });
});

describe('exchangeGoogleCode', () => {
    const config = { clientId: 'cid', clientSecret: 'sec' };

    it('posts the code and returns the id token', async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ id_token: 'tok' }),
        });

        vi.stubGlobal('fetch', fetchMock);

        expect(await exchangeGoogleCode(config, 'https://app.test', 'c1')).toBe(
            'tok'
        );

        const [url, init] = fetchMock.mock.calls[0];

        const body = init.body as URLSearchParams;

        expect(url).toBe('https://oauth2.googleapis.com/token');
        expect(body.get('code')).toBe('c1');
        expect(body.get('client_secret')).toBe('sec');
        expect(body.get('grant_type')).toBe('authorization_code');
        expect(body.get('redirect_uri')).toBe(
            'https://app.test/auth/google/callback'
        );
    });

    it('returns null on a failed response or a missing token', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
        expect(await exchangeGoogleCode(config, 'https://a', 'c')).toBeNull();

        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
        );
        expect(await exchangeGoogleCode(config, 'https://a', 'c')).toBeNull();
    });
});
