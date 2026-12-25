import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    sessionUserId: vi.fn(),
    getUser: vi.fn(),
    handleStripeEvent: vi.fn(),
    checkout: vi.fn(),
    portal: vi.fn(),
    state: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/auth', () => ({ getSessionUserId: h.sessionUserId }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: h.getUser } }),
}));
vi.mock('@/lib/server/billing/webhook', async (orig) => ({
    ...(await orig<typeof import('@/lib/server/billing/webhook')>()),
    handleStripeEvent: h.handleStripeEvent,
}));
vi.mock('@/lib/server/billing/checkout', () => ({
    createCheckoutSession: h.checkout,
}));
vi.mock('@/lib/server/billing/portal', () => ({
    createPortalSession: h.portal,
}));
vi.mock('@/lib/server/billing/state', () => ({ getBillingState: h.state }));

import { POST as checkout } from '../checkout/route';
import { GET as me } from '../me/route';
import { POST as portal } from '../portal/route';
import { POST as webhook } from '../webhook/route';

import { API_ERRORS } from '@/lib/constants/api-errors';

const ORIGIN = 'https://app.test';

const SECRET = 'whsec_test';

const EVENT = JSON.stringify({ id: 'evt_1', object: 'event', type: 'x' });

const post = (path: string, body?: string, headers?: HeadersInit) =>
    new Request(`https://evil.test/api/billing/${path}`, {
        method: 'POST',
        body,
        headers,
    });

const sign = (payload: string, secret = SECRET) => ({
    'stripe-signature': Stripe.webhooks.generateTestHeaderString({
        payload,
        secret,
    }),
});

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_x');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET);
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', ORIGIN);
    h.sessionUserId.mockResolvedValue('u1');
    h.getUser.mockResolvedValue({
        data: { user: { id: 'u1', email: 'u1@test.invalid' } },
    });
});

describe('without a session', () => {
    beforeEach(() => {
        h.sessionUserId.mockResolvedValue(null);
        h.getUser.mockResolvedValue({ data: { user: null } });
    });

    it.each([
        [
            'checkout',
            () =>
                checkout(
                    post('checkout', '{"plan":"hero","interval":"month"}')
                ),
            h.checkout,
        ],
        ['portal', () => portal(post('portal')), h.portal],
        ['me', () => me(), h.state],
    ])('%s answers 401', async (_name, call, service) => {
        expect((await call()).status).toBe(401);
        expect(service).not.toHaveBeenCalled();
    });
});

describe('POST /api/billing/webhook', () => {
    it('hands a signed event over without a session', async () => {
        h.sessionUserId.mockResolvedValue(null);
        h.handleStripeEvent.mockResolvedValue(true);

        const res = await webhook(post('webhook', EVENT, sign(EVENT)));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ received: true, duplicate: false });
        expect(h.handleStripeEvent).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ id: 'evt_1' })
        );
    });

    it.each([
        ['no signature', EVENT, undefined],
        ['a foreign secret', EVENT, sign(EVENT, 'whsec_other')],
        ['a changed body', `${EVENT} `, sign(EVENT)],
    ])('answers 400 with %s', async (_name, body, headers) => {
        const res = await webhook(post('webhook', body, headers));

        expect(res.status).toBe(400);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.BILLING_WEBHOOK_INVALID,
        });
        expect(h.handleStripeEvent).not.toHaveBeenCalled();
    });

    it('answers 500 when processing fails, so Stripe retries', async () => {
        h.handleStripeEvent.mockRejectedValue(new Error('db down'));

        const res = await webhook(post('webhook', EVENT, sign(EVENT)));

        expect(res.status).toBe(500);
    });
});

describe('POST /api/billing/checkout', () => {
    it.each([
        ['malformed JSON', '{oops'],
        ['a free plan', '{"plan":"free","interval":"month"}'],
        ['an unknown interval', '{"plan":"hero","interval":"week"}'],
    ])('answers 400 for %s', async (_name, body) => {
        expect((await checkout(post('checkout', body))).status).toBe(400);
        expect(h.checkout).not.toHaveBeenCalled();
    });

    it('takes the user from the session and the return URL from the config', async () => {
        h.checkout.mockResolvedValue({ url: 'https://stripe.test/c' });

        const res = await checkout(
            post(
                'checkout',
                '{"plan":"hero","interval":"month","userId":"someone-else"}'
            )
        );

        expect(await res.json()).toEqual({ url: 'https://stripe.test/c' });
        expect(h.checkout).toHaveBeenCalledExactlyOnceWith({
            plan: 'hero',
            interval: 'month',
            userId: 'u1',
            email: 'u1@test.invalid',
            origin: ORIGIN,
        });
    });
});

describe('POST /api/billing/portal', () => {
    it('opens the portal of the session user', async () => {
        h.portal.mockResolvedValue({ url: 'https://stripe.test/p' });

        const res = await portal(post('portal'));

        expect(await res.json()).toEqual({ url: 'https://stripe.test/p' });
        expect(h.portal).toHaveBeenCalledExactlyOnceWith('u1', ORIGIN);
    });
});

describe('GET /api/billing/me', () => {
    it('returns the state of the session user and forbids caching', async () => {
        h.state.mockResolvedValue({ plan: 'hero' });

        const res = await me();

        expect(await res.json()).toEqual({ plan: 'hero' });
        expect(h.state).toHaveBeenCalledExactlyOnceWith('u1');
        expect(res.headers.get('cache-control')).toContain('no-store');
    });
});

describe('checkout rate limit', () => {
    it('stops a user who keeps opening sessions', async () => {
        h.sessionUserId.mockResolvedValue('u-flood');
        h.getUser.mockResolvedValue({
            data: { user: { id: 'u-flood', email: 'f@test.invalid' } },
        });
        h.checkout.mockResolvedValue({ url: 'https://stripe.test/s' });

        const call = () =>
            checkout(post('checkout', '{"plan":"hero","interval":"month"}'));

        for (let i = 0; i < 10; i++) expect((await call()).status).toBe(200);

        const refused = await call();

        expect(refused.status).toBe(429);
        expect(refused.headers.get('Retry-After')).toBeTruthy();
        expect(h.checkout).toHaveBeenCalledTimes(10);
    });
});
