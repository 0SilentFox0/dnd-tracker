import { Prisma } from '@prisma/client';
import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    retrieve: vi.fn(),
    sendAlert: vi.fn(),
    logError: vi.fn(),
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
vi.mock('@/lib/server/ops/notify', () => ({ sendAlert: h.sendAlert }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: vi.fn(), info: vi.fn(), error: h.logError },
}));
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
    h.sendAlert.mockResolvedValue({ telegram: 'ok', email: 'off' });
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
        expect(h.sendAlert).not.toHaveBeenCalled();
    });

    describe('refunds and disputes', () => {
        const dispute = (ageSeconds = 0) =>
            ({
                ...event('charge.dispute.created', {
                    id: 'dp_1',
                    charge: 'ch_1',
                    payment_intent: 'pi_1',
                    amount: 1500,
                    currency: 'eur',
                    reason: 'fraudulent',
                }),
                livemode: true,
                created: Math.floor(Date.now() / 1000) - ageSeconds,
            }) as Stripe.Event;

        const refund = event('charge.refunded', {
            id: 'ch_1',
            payment_intent: null,
            customer: 'cus_1',
            amount: 14900,
            amount_refunded: 5000,
            currency: 'eur',
        });

        const sent = () => h.sendAlert.mock.calls[0][0];

        it('tells the admin about a dispute and leaves the plan alone', async () => {
            expect(await handleStripeEvent(dispute())).toBe(true);

            expect(h.sendAlert).toHaveBeenCalledOnce();
            expect(sent().severity).toBe('crit');

            for (const part of [
                'dp_1',
                '15.00 EUR',
                'fraudulent',
                'https://dashboard.stripe.com/payments/pi_1',
            ])
                expect(sent().body).toContain(part);

            expect(h.retrieve).not.toHaveBeenCalled();
            expect(h.db.subscription.upsert).not.toHaveBeenCalled();
            expect(h.db.subscription.updateMany).not.toHaveBeenCalled();
        });

        it('tells the admin about a partial refund, linking to test mode', async () => {
            await handleStripeEvent(refund);

            expect(sent().severity).toBe('warn');

            for (const part of [
                '50.00 EUR of 149.00 EUR',
                'cus_1',
                'https://dashboard.stripe.com/test/payments/ch_1',
            ])
                expect(sent().body).toContain(part);

            expect(h.db.subscription.upsert).not.toHaveBeenCalled();
        });

        it('sends nothing for a repeated delivery', async () => {
            h.db.stripeEvent.create.mockRejectedValue(dup());
            h.db.stripeEvent.findUnique.mockResolvedValue({
                processedAt: new Date(),
                completedAt: new Date(),
            });

            expect(await handleStripeEvent(dispute())).toBe(false);
            expect(h.sendAlert).not.toHaveBeenCalled();
        });

        it('asks Stripe to retry while no channel delivered a fresh event', async () => {
            h.sendAlert.mockResolvedValue({ telegram: 'fail', email: 'off' });

            await expect(handleStripeEvent(dispute())).rejects.toThrow(
                /not delivered/
            );
            expect(h.db.stripeEvent.delete).toHaveBeenCalledWith({
                where: { id: 'evt_1' },
            });
        });

        it.each([
            ['an old event', { telegram: 'fail', email: 'fail' }, 7200],
            ['no configured channel', { telegram: 'off', email: 'off' }, 0],
        ])('only logs with %s', async (_name, result, age) => {
            h.sendAlert.mockResolvedValue(result);

            expect(await handleStripeEvent(dispute(age))).toBe(true);
            expect(h.logError).toHaveBeenCalledWith(
                expect.stringContaining('charge.dispute.created'),
                expect.objectContaining({ eventId: 'evt_1' })
            );
        });
    });
});
