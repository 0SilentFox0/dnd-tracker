import type { Prisma } from '@prisma/client';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { invalidateAllReference } from '@/lib/cache/tags';
import { CampaignKind } from '@/lib/constants/campaign/campaigns';
import { DAY_MS } from '@/lib/constants/platform/time';
import { prisma } from '@/lib/db';
import {
    planUserStorage,
    removeStoragePlan,
    type StoragePlan,
} from '@/lib/server/account/storage-cleanup';
import {
    AccountDeleteBlockedError,
    findBlockingTemplates,
} from '@/lib/server/account/template-guard';
import { reassignUserParticipants } from '@/lib/server/battles/reassign-user-participants';
import {
    cancelUserSubscriptions,
    loadStripeBinding,
    purgeStripeCustomer,
    type StripeBinding,
} from '@/lib/server/billing/customer-subscriptions';
import {
    deleteCampaignRows,
    deleteTemplateBaseRows,
} from '@/lib/server/campaigns/lifecycle/delete-campaign-rows';
import { eraseNotesOf } from '@/lib/server/characters/private-notes';
import { terminateUserSockets } from '@/lib/server/pusher/terminate-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { hashEmail } from '@/lib/utils/admin/email-hash';

type Deps = {
    removeAuthUser?: (id: string) => Promise<void>;
    removeFiles?: (plan: StoragePlan) => Promise<void>;
    planStorage?: typeof planUserStorage;
    reassignParticipants?: typeof reassignUserParticipants;
    cancelSubscriptions?: typeof cancelUserSubscriptions;
    loadBinding?: (userId: string) => Promise<StripeBinding | null>;
    purgeCustomer?: typeof purgeStripeCustomer;
};

const TX_OPTIONS = { timeout: 60_000, maxWait: 10_000 };

export async function removeAuthUserById(id: string): Promise<void> {
    const { error } = await createAdminClient().auth.admin.deleteUser(id);

    if (!error) return;

    const e = error as { status?: number; code?: string };

    if (e.status === 404 || e.code === 'user_not_found') return;

    throw error;
}

/** characters.controlledBy is NOT NULL, so the FK's SET NULL would abort the delete */
async function handHeroesToDms(tx: Prisma.TransactionClient, userId: string) {
    await eraseNotesOf(tx, userId);

    const heroes = await tx.character.findMany({
        where: { controlledBy: userId },
        select: { id: true, campaign: { select: { dmUserId: true } } },
    });

    for (const hero of heroes)
        await tx.character.update({
            where: { id: hero.id },
            data: { controlledBy: hero.campaign.dmUserId },
        });

    return heroes.map((hero) => hero.campaign.dmUserId);
}

/** Files outlive the DB commit, so a failed plan only leaves orphans to clean up by hand */
async function sweepFiles(userId: string, campaignIds: string[], deps: Deps) {
    const plan = await (deps.planStorage ?? planUserStorage)(
        userId,
        campaignIds
    ).catch((e) => {
        console.error('[account-delete] storage plan failed, files remain', {
            userId,
            campaignIds,
            error: errorName(e),
        });

        return [] as StoragePlan;
    });

    await (deps.removeFiles ?? removeStoragePlan)(plan).catch((e) =>
        console.warn('[account-delete] storage cleanup failed', errorName(e))
    );
}

export async function deleteAccount(
    userId: string,
    deps: Deps = {},
    opts: { by?: 'self' | 'admin' } = {}
): Promise<{ deletedCampaigns: number }> {
    const removeAuthUser = deps.removeAuthUser ?? removeAuthUserById;

    // a blocked deletion must not cost the user their subscription, so check before cancelling (the transaction re-checks under lock)
    const preBlocking = await findBlockingTemplates(userId);

    if (preBlocking.length) throw new AccountDeleteBlockedError(preBlocking);

    const binding = await (deps.loadBinding ?? loadStripeBinding)(userId);

    await (deps.cancelSubscriptions ?? cancelUserSubscriptions)(userId);

    const result = await prisma.$transaction(async (tx) => {
        // locks block concurrent clones/syncs of these templates (FK key-share) until commit
        await tx.$queryRaw`SELECT id FROM campaigns WHERE "dmUserId" = ${userId} AND kind = ${CampaignKind.TEMPLATE} FOR UPDATE`;

        const blocking = await findBlockingTemplates(userId, tx);

        if (blocking.length) throw new AccountDeleteBlockedError(blocking);

        const owned = await tx.campaign.findMany({
            where: { dmUserId: userId },
            select: { id: true, kind: true },
        });

        const campaignIds = owned.map((c) => c.id);

        const templateIds = owned
            .filter((c) => c.kind === CampaignKind.TEMPLATE)
            .map((c) => c.id);

        const members = await tx.campaignMember.findMany({
            where: { campaignId: { in: campaignIds } },
            select: { userId: true },
        });

        const joined = await tx.campaignMember.findMany({
            where: { userId, campaignId: { notIn: campaignIds } },
            select: { campaign: { select: { dmUserId: true } } },
        });

        for (const campaignId of campaignIds)
            await deleteCampaignRows(tx, campaignId);

        await deleteTemplateBaseRows(tx, templateIds);

        // no FK on these, so they would outlive the user
        await tx.assistantReceipt.deleteMany({
            where: { OR: [{ userId }, { campaignId: { in: campaignIds } }] },
        });
        await tx.assistantIntent.deleteMany({ where: { userId } });
        await tx.aiThread.deleteMany({ where: { userId } });
        await tx.apiToken.deleteMany({ where: { userId } });
        await tx.compendiumImportRun.deleteMany({ where: { userId } });
        await tx.battleScene.updateMany({
            where: { ownerUserId: userId },
            data: { ownerUserId: null },
        });

        const heirs = await handHeroesToDms(tx, userId);

        const account = await tx.user.findUnique({
            where: { id: userId },
            select: { createdAt: true, email: true },
        });

        const trial = await tx.billingCustomer.findUnique({
            where: { userId },
            select: { trialUsed: true },
        });

        if (account)
            await tx.accountDeletion.create({
                data: {
                    userId,
                    by: opts.by ?? 'self',
                    accountAgeDays: Math.floor(
                        (Date.now() - account.createdAt.getTime()) / DAY_MS
                    ),
                    campaigns: owned.length,
                    trialUsed: trial?.trialUsed ?? false,
                    emailHash: hashEmail(
                        account.email,
                        process.env.ADMIN_HASH_SECRET
                    ),
                },
            });

        await tx.user.deleteMany({ where: { id: userId } });

        const affected = new Set([
            ...members.map((m) => m.userId),
            ...joined.map((m) => m.campaign.dmUserId),
            ...heirs,
        ]);

        affected.delete(userId);

        return { campaignIds, affectedUserIds: [...affected] };
    }, TX_OPTIONS);

    const { campaignIds, affectedUserIds } = result;

    terminateUserSockets(userId, { action: 'delete account' });

    if (binding)
        await (deps.purgeCustomer ?? purgeStripeCustomer)(binding).catch(
            () => undefined
        );

    await invalidateCampaignLists([...affectedUserIds, userId]).catch(
        () => undefined
    );

    try {
        for (const campaignId of campaignIds)
            invalidateAllReference(campaignId);
    } catch (e) {
        console.warn(
            '[account-delete] cache invalidation failed',
            errorName(e)
        );
    }

    // personal files are few and go while a retry is still possible
    await sweepFiles(userId, [], deps);

    // keyed by userId (not the users row) so a retry after the commit still runs it
    await (deps.reassignParticipants ?? reassignUserParticipants)(userId).catch(
        (e) =>
            console.error('[account-delete] battle reassign failed', {
                error: errorName(e),
            })
    );

    // before the campaign files: their scan reads every table and may outlast the request
    const authFailure = await removeAuthUser(userId).then(
        () => null,
        (error: unknown) => ({ error })
    );

    if (campaignIds.length) await sweepFiles(userId, campaignIds, deps);

    if (authFailure) throw authFailure.error;

    return { deletedCampaigns: campaignIds.length };
}

const errorName = (e: unknown) => (e instanceof Error ? e.name : 'unknown');
