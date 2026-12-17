import { afterEach, describe, expect, it, vi } from 'vitest';

import { billingOrigin } from '../origin';

const req = new Request('https://evil.test/api/billing/checkout');

afterEach(() => vi.unstubAllEnvs());

describe('billingOrigin', () => {
    it('uses the configured site origin over the request host', () => {
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://critnest.com/some/path');

        expect(billingOrigin(req)).toBe('https://critnest.com');
    });

    it('falls back to the request origin when unset or malformed', () => {
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');

        expect(billingOrigin(req)).toBe('https://evil.test');

        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'not a url');

        expect(billingOrigin(req)).toBe('https://evil.test');
    });
});
