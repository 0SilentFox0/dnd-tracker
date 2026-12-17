import { describe, expect, it } from 'vitest';

import { callOrigins, ENFORCED_CSP, nonceCsp, STATIC_REPORT_ONLY_CSP } from '@/lib/security/csp';

// Vercel Web Analytics loads /_vercel/insights/script.js and posts to /_vercel/insights/view, both same-origin
describe('csp and Vercel Web Analytics', () => {
    it('static policy allows the same-origin script and beacon', () => {
        expect(STATIC_REPORT_ONLY_CSP).toMatch(/script-src 'self'/);
        expect(STATIC_REPORT_ONLY_CSP).toContain("connect-src 'self'");
    });

    it('nonce policy keeps connect-src self and relies on strict-dynamic for the injected script', () => {
        const csp = nonceCsp('abc');

        expect(csp).toContain("connect-src 'self'");
        expect(csp).toContain("'strict-dynamic'");
    });

    it('the enforced baseline does not restrict scripts or connections', () => {
        expect(ENFORCED_CSP).not.toContain('script-src');
        expect(ENFORCED_CSP).not.toContain('connect-src');
    });
});

describe('callOrigins', () => {
    it('keeps the port and the secure scheme', () => {
        expect(callOrigins('wss://lk.example.com:7443')).toBe(
            ' https://lk.example.com:7443 wss://lk.example.com:7443'
        );
    });

    it('maps a dev ws:// url to ws and http', () => {
        expect(callOrigins('ws://localhost:7880')).toBe(
            ' http://localhost:7880 ws://localhost:7880'
        );
    });

    it('adds the cloud wildcard and ignores garbage', () => {
        expect(callOrigins('wss://p.livekit.cloud')).toContain('https://*.livekit.cloud');
        expect(callOrigins('not a url')).toBe('');
        expect(callOrigins('')).toBe('');
    });
});
