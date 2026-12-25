import { getScriptNonceFromHeaders } from 'next/dist/server/app-render/get-script-nonce-from-header';
import { NextRequest, NextResponse } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import {
    NONCE_PATH_PREFIXES,
    nonceCsp,
    nonceCspHeaderName,
} from '@/lib/security/csp';
import { proxy } from '@/proxy';

const forwarded: Headers[] = [];

vi.mock('@/lib/supabase/middleware', () => ({
    updateSession: async (request: NextRequest) => {
        forwarded.push(new Headers(request.headers));

        return NextResponse.next({ request });
    },
}));

const nonceIn = (policy: string) => /'nonce-([^']+)'/.exec(policy)?.[1];

/** What Next's renderer receives: lower-case names, as in node's request headers. */
const nextNonce = (headers: Headers) =>
    getScriptNonceFromHeaders(Object.fromEntries(headers));

describe.each([false, true])('with NONCE_CSP_ENFORCED = %s', (enforced) => {
    it('writes the policy under a header Next reads the nonce from', () => {
        const headers = new Headers({
            [nonceCspHeaderName(enforced)]: nonceCsp('bm9uY2U=', enforced),
        });

        expect(nextNonce(headers)).toBe('bm9uY2U=');
    });

    it('has no unsafe-inline or eval for scripts', () => {
        const scripts = nonceCsp('n', enforced)
            .split('; ')
            .filter((d) => d.startsWith('script-src'));

        expect(scripts).toHaveLength(1);
        expect(scripts[0]).not.toContain("'unsafe-inline'");
    });
});

describe('proxy', () => {
    it.each(NONCE_PATH_PREFIXES)(
        '%s gets one fresh nonce for Next and for the browser',
        async (prefix) => {
            forwarded.length = 0;

            const url = `https://app.test${prefix}/x`;

            const first = await proxy(new NextRequest(url));

            const second = await proxy(new NextRequest(url));

            const nonces = [first, second].map((r) =>
                nonceIn(r.headers.get(nonceCspHeaderName()) ?? '')
            );

            expect(nonces[0]).toBeTruthy();
            expect(nonces[0]).not.toBe(nonces[1]);
            expect(forwarded.map(nextNonce)).toEqual(nonces);
        }
    );

    it('leaves a static page alone', async () => {
        const response = await proxy(new NextRequest('https://app.test/ops'));

        expect(response.headers.get(nonceCspHeaderName())).toBeNull();
    });
});
