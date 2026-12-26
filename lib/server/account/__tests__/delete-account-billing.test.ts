import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    transaction: vi.fn(),
    findBlocking: vi.fn(),
    terminate: vi.fn(),
}));

vi.mock('@/lib/server/pusher/terminate-user', () => ({
    terminateUserSockets: h.terminate,
}));

vi.mock('@/lib/db', () => ({ prisma: { $transaction: h.transaction } }));
vi.mock('@/lib/server/account/template-guard', async (importActual) => ({
    ...(await importActual<
        typeof import('@/lib/server/account/template-guard')
    >()),
    findBlockingTemplates: h.findBlocking,
}));

import { deleteAccount } from '../delete-account';
import { AccountDeleteBlockedError } from '../template-guard';

const binding = { stripeCustomerId: 'cus_1', openCheckoutSessionId: 'cs_1' };

beforeEach(() => {
    vi.resetAllMocks();
    h.findBlocking.mockResolvedValue([]);
});

describe('deleteAccount billing', () => {
    it('aborts before touching the database when subscriptions cannot be cancelled', async () => {
        const removeAuthUser = vi.fn();

        await expect(
            deleteAccount('u1', {
                loadBinding: vi.fn().mockResolvedValue(binding),
                cancelSubscriptions: vi
                    .fn()
                    .mockRejectedValue(new Error('boom')),
                removeAuthUser,
            })
        ).rejects.toThrow('boom');

        expect(h.transaction).not.toHaveBeenCalled();
        expect(removeAuthUser).not.toHaveBeenCalled();
    });

    it('does not cancel subscriptions when published templates block the deletion', async () => {
        h.findBlocking.mockResolvedValue(['tpl_1']);

        const cancelSubscriptions = vi.fn();

        await expect(
            deleteAccount('u1', {
                loadBinding: vi.fn().mockResolvedValue(binding),
                cancelSubscriptions,
            })
        ).rejects.toBeInstanceOf(AccountDeleteBlockedError);

        expect(cancelSubscriptions).not.toHaveBeenCalled();
        expect(h.transaction).not.toHaveBeenCalled();
    });

    it('purges the Stripe customer only after the transaction commits', async () => {
        const order: string[] = [];

        h.transaction.mockImplementation(async () => {
            order.push('commit');

            return { campaignIds: [], affectedUserIds: [] };
        });

        const purgeCustomer = vi.fn(async () => {
            order.push('purge');
        });

        await deleteAccount('u1', {
            loadBinding: vi.fn().mockResolvedValue(binding),
            cancelSubscriptions: vi.fn(async () => {
                order.push('cancel');
            }),
            purgeCustomer,
            planStorage: vi.fn().mockResolvedValue([]),
            removeFiles: vi.fn().mockResolvedValue(undefined),
            reassignParticipants: vi.fn().mockResolvedValue(undefined),
            removeAuthUser: vi.fn().mockResolvedValue(undefined),
        });

        expect(order).toEqual(['cancel', 'commit', 'purge']);
        expect(purgeCustomer).toHaveBeenCalledWith(binding);
    });

    const tracked = (order: string[], removeAuthUser: () => Promise<void>) => ({
        loadBinding: vi.fn().mockResolvedValue(null),
        cancelSubscriptions: vi.fn(),
        planStorage: vi.fn(async (_: string, campaignIds: string[]) => {
            order.push(`scan ${campaignIds.join() || 'personal'}`);

            return [];
        }),
        removeFiles: vi.fn().mockResolvedValue(undefined),
        reassignParticipants: vi.fn().mockResolvedValue(undefined),
        removeAuthUser,
    });

    it('takes the sign-in away before the slow scan of campaign files', async () => {
        const order: string[] = [];

        h.transaction.mockResolvedValue({
            campaignIds: ['c1'],
            affectedUserIds: [],
        });

        await deleteAccount(
            'u1',
            tracked(order, async () => {
                order.push('auth');
            })
        );

        expect(order).toEqual(['scan personal', 'auth', 'scan c1']);
        expect(h.terminate).toHaveBeenCalledWith('u1', {
            action: 'delete account',
        });
    });

    it('still cleans campaign files when the sign-in cannot be removed, then fails', async () => {
        const order: string[] = [];

        h.transaction.mockResolvedValue({
            campaignIds: ['c1'],
            affectedUserIds: [],
        });

        await expect(
            deleteAccount(
                'u1',
                tracked(order, async () => {
                    throw new Error('auth down');
                })
            )
        ).rejects.toThrow('auth down');

        expect(order).toContain('scan c1');
    });

    it('does not purge the customer when the transaction fails', async () => {
        h.transaction.mockRejectedValue(new Error('tx failed'));

        const purgeCustomer = vi.fn();

        await expect(
            deleteAccount('u1', {
                loadBinding: vi.fn().mockResolvedValue(binding),
                cancelSubscriptions: vi.fn(),
                purgeCustomer,
            })
        ).rejects.toThrow('tx failed');

        expect(purgeCustomer).not.toHaveBeenCalled();
    });
});
