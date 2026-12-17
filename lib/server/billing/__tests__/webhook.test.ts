import { Prisma } from '@prisma/client';
import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    retrieve: vi.fn(),
    db: {
        $transaction: vi.fn(),
        $executeRaw: vi.fn(),
        stripeEvent: {
            create: vi.fn(),
            delete: vi.fn(),
            findUnique: vi.fn(),
            updateMany: vi.fn(),
            update: vi.fn(),
        },
        subscription: { upsert: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
        billingCustomer: { findUnique: vi.fn(), upsert: vi.fn() },
        user: { findUnique: vi.fn() },
    },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('../stripe', async (importActual) => {
    const actual = await importActual<typeof import('../stripe')>();

    return {
        ...actual,
        getStripe: () => ({
            subscriptions: { retrieve: h.retrieve },
            webhooks: Stripe.webhooks,
        }),
    };
});

import { syncSubscription } from '../sync';
import { handleStripeEvent, verifyWebhook } from '../webhook';

const SECRET = 'whsec_test';

function subscription(
    overrides: Record<string, unknown> = {}
): Stripe.Subscription {
    return {
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        cancel_at_period_end: false,
        trial_end: null,
        metadata: { userId: 'u1' },
        items: {
            data: [
                {
                    current_period_end: 1_800_000_000,
                    price: { lookup_key: 'legend_yearly' },
                },
            ],
        },
        ...overrides,
    } as unknown as Stripe.Subscription;
}

const event = (type: string, object: unknown): Stripe.Event =>
    ({ id: 'evt_1', type, data: { object } }) as unknown as Stripe.Event;

beforeEach(() => {
    vi.resetAllMocks();
    h.db.stripeEvent.create.mockResolvedValue({});
    h.db.stripeEvent.delete.mockResolvedValue({});
    h.db.stripeEvent.update.mockResolvedValue({});
    h.db.$transaction.mockImplementation(async (fn) => fn(h.db));
    h.db.subscription.count.mockResolvedValue(0);
    process.env.STRIPE_SECRET_KEY = 'sk_test_x';
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    h.db.user.findUnique.mockResolvedValue({ id: 'u1' });
    h.retrieve.mockImplementation(async () => subscription());
});

describe('verifyWebhook', () => {
    const payload = JSON.stringify({ id: 'evt_1', object: 'event' });

    const sign = (body: string, secret = SECRET) =>
        Stripe.webhooks.generateTestHeaderString({
            payload: body,
            secret,
        });

    it('accepts a valid signature', () => {
        expect(verifyWebhook(payload, sign(payload)).id).toBe('evt_1');
    });

    it('rejects a wrong signature, a tampered body and a missing header', () => {
        expect(() => verifyWebhook(payload, sign(payload, 'whsec_other'))).toThrow(
            expect.objectContaining({ status: 400 })
        );
        expect(() => verifyWebhook(payload + ' ', sign(payload))).toThrow(
            expect.objectContaining({ status: 400 })
        );
        expect(() => verifyWebhook(payload, null)).toThrow(
            expect.objectContaining({ status: 400 })
        );
    });

    it('answers 503 when the secret is not configured', () => {
        delete process.env.STRIPE_WEBHOOK_SECRET;

        expect(() => verifyWebhook(payload, sign(payload))).toThrow(
            expect.objectContaining({ status: 503 })
        );
    });
});

describe('syncSubscription', () => {
    it('upserts plan, interval and period end from the price lookup key', async () => {
        await syncSubscription(subscription());

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'sub_1' },
                update: expect.objectContaining({
                    userId: 'u1',
                    plan: 'legend',
                    interval: 'year',
                    status: 'active',
                    currentPeriodEnd: new Date(1_800_000_000_000),
                }),
            })
        );
    });

    it('marks the trial as used', async () => {
        await syncSubscription(subscription({ trial_end: 1_800_000_000 }));

        expect(h.db.billingCustomer.upsert).toHaveBeenCalledWith(
            expect.objectContaining({ update: { trialUsed: true } })
        );
    });

    it('falls back to the customer mapping without metadata', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue({ userId: 'u1' });

        await syncSubscription(subscription({ metadata: {} }));

        expect(h.db.subscription.upsert).toHaveBeenCalledOnce();
    });

    it('throws on an unknown price and skips an unknown user', async () => {
        await expect(
            syncSubscription(
                subscription({
                    items: {
                        data: [{ current_period_end: 1, price: { lookup_key: null } }],
                    },
                }),
                { eventCreated: Math.floor(Date.now() / 1000) }
            )
        ).rejects.toThrow(/no plan/);

        h.db.user.findUnique.mockResolvedValue(null);

        await syncSubscription(subscription({ metadata: {} }));

        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });
});

describe('handleStripeEvent', () => {
    it('syncs subscription events once', async () => {
        const processed = await handleStripeEvent(
            event('customer.subscription.updated', subscription())
        );

        expect(processed).toBe(true);
        expect(h.db.stripeEvent.create).toHaveBeenCalledWith({
            data: { id: 'evt_1', type: 'customer.subscription.updated' },
        });
        expect(h.db.subscription.upsert).toHaveBeenCalledOnce();
    });

    it('stores Stripe\'s current state, not a stale event payload', async () => {
        h.retrieve.mockResolvedValue(subscription({ status: 'canceled' }));

        await handleStripeEvent(
            event(
                'customer.subscription.updated',
                subscription({ status: 'active' })
            )
        );

        expect(h.retrieve).toHaveBeenCalledWith('sub_1', {
            expand: ['items.data.price.product'],
        });
        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ status: 'canceled' }),
            })
        );
    });

    it('falls back to the payload when the subscription is gone', async () => {
        h.retrieve.mockRejectedValue({ statusCode: 404 });

        await handleStripeEvent(
            event('customer.subscription.deleted', subscription())
        );

        expect(h.db.subscription.upsert).toHaveBeenCalledOnce();
    });

    const dup = () =>
        new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 'x',
        });

    it('marks the event completed after processing', async () => {
        await handleStripeEvent(
            event('customer.subscription.updated', subscription())
        );

        expect(h.db.stripeEvent.update).toHaveBeenCalledWith({
            where: { id: 'evt_1' },
            data: { completedAt: expect.any(Date) },
        });
    });

    it('ignores a duplicate of a completed event', async () => {
        h.db.stripeEvent.create.mockRejectedValue(dup());
        h.db.stripeEvent.findUnique.mockResolvedValue({
            processedAt: new Date(),
            completedAt: new Date(),
        });

        expect(
            await handleStripeEvent(
                event('customer.subscription.updated', subscription())
            )
        ).toBe(false);
        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });

    it('fails a fresh in-flight duplicate so Stripe retries later', async () => {
        h.db.stripeEvent.create.mockRejectedValue(dup());
        h.db.stripeEvent.findUnique.mockResolvedValue({
            processedAt: new Date(),
            completedAt: null,
        });

        await expect(
            handleStripeEvent(
                event('customer.subscription.updated', subscription())
            )
        ).rejects.toThrow(/another delivery/);
        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });

    it('takes over a stale unfinished event', async () => {
        h.db.stripeEvent.create.mockRejectedValue(dup());
        h.db.stripeEvent.findUnique.mockResolvedValue({
            processedAt: new Date(Date.now() - 10 * 60_000),
            completedAt: null,
        });
        h.db.stripeEvent.updateMany.mockResolvedValue({ count: 1 });

        expect(
            await handleStripeEvent(
                event('customer.subscription.updated', subscription())
            )
        ).toBe(true);
        expect(h.db.subscription.upsert).toHaveBeenCalledOnce();
    });

    it('lets only one retry take over a stale event', async () => {
        h.db.stripeEvent.create.mockRejectedValue(dup());
        h.db.stripeEvent.findUnique.mockResolvedValue({
            processedAt: new Date(Date.now() - 10 * 60_000),
            completedAt: null,
        });
        h.db.stripeEvent.updateMany.mockResolvedValue({ count: 0 });

        await expect(
            handleStripeEvent(
                event('customer.subscription.updated', subscription())
            )
        ).rejects.toThrow(/another delivery/);
    });

    it('releases the event id when processing fails so Stripe retries', async () => {
        h.db.subscription.upsert.mockRejectedValue(new Error('db down'));

        await expect(
            handleStripeEvent(
                event('customer.subscription.created', subscription())
            )
        ).rejects.toThrow('db down');

        expect(h.db.stripeEvent.delete).toHaveBeenCalledWith({
            where: { id: 'evt_1' },
        });
    });

    it('keeps the original error when the release itself fails', async () => {
        h.db.subscription.upsert.mockRejectedValue(new Error('db down'));
        h.db.stripeEvent.delete.mockRejectedValue(new Error('cleanup failed'));

        await expect(
            handleStripeEvent(
                event('customer.subscription.created', subscription())
            )
        ).rejects.toThrow('db down');
    });

    it('does nothing for unrelated events', async () => {
        await handleStripeEvent(event('charge.succeeded', {}));

        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });
});
