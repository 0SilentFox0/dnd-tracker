import { Prisma } from '@prisma/client';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CampaignKind,
    CampaignRole,
    CampaignStatus,
    isDemoCopy,
} from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { assertLimit, getUserPlan } from '@/lib/server/billing/entitlements';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { ensureDbUser, PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import type { AuthUserResult } from '@/lib/utils/api/api-auth';
import { normalizeInviteCode } from '@/lib/utils/campaigns/invite-link';

export type JoinFailure = {
    kind: 'error';
    ok: false;
    error: (typeof API_ERRORS)[keyof typeof API_ERRORS];
    status: 400 | 403 | 404;
};

const failure = (
    error: JoinFailure['error'],
    status: JoinFailure['status']
): JoinFailure => ({ kind: 'error', ok: false, error, status });

type JoinTarget = {
    kind: string;
    status: string;
    demoOwnerId?: string | null;
    members: Array<{ userId: string }>;
};

export function checkJoinable(
    campaign: JoinTarget | null,
    userId: string
): JoinFailure | null {
    if (!campaign) return failure(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    if (campaign.kind === CampaignKind.TEMPLATE)
        return failure(API_ERRORS.TEMPLATE_NOT_JOINABLE, 403);

    if (isDemoCopy(campaign)) return failure(API_ERRORS.DEMO_NOT_JOINABLE, 403);

    if (campaign.status !== CampaignStatus.ACTIVE)
        return failure(API_ERRORS.CAMPAIGN_NOT_ACTIVE, 400);

    if (campaign.members.some((m) => m.userId === userId))
        return failure(API_ERRORS.ALREADY_MEMBER, 400);

    return null;
}

export type JoinPreview =
    | { kind: 'member'; campaignId: string }
    | {
          kind: 'joinable';
          campaign: { id: string; name: string; dmName: string };
      }
    | JoinFailure;

export async function getJoinPreview(
    userId: string,
    inviteCode: string
): Promise<JoinPreview> {
    const campaign = await prisma.campaign.findUnique({
        where: { inviteCode: normalizeInviteCode(inviteCode) },
        select: {
            id: true,
            name: true,
            kind: true,
            status: true,
            dmUserId: true,
            demoOwnerId: true,
            members: {
                select: {
                    userId: true,
                    role: true,
                    user: { select: { displayName: true } },
                },
            },
        },
    });

    if (campaign?.members.some((m) => m.userId === userId))
        return { kind: 'member', campaignId: campaign.id };

    const rejected = checkJoinable(campaign, userId);

    if (rejected || !campaign)
        return rejected ?? failure(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const dm =
        campaign.members.find((m) => m.userId === campaign.dmUserId) ??
        campaign.members.find((m) => m.role === CampaignRole.DM);

    return {
        kind: 'joinable',
        campaign: {
            id: campaign.id,
            name: campaign.name,
            dmName: dm?.user.displayName ?? '',
        },
    };
}

export async function joinCampaignByCode(
    userId: string,
    authUser: AuthUserResult['authUser'],
    inviteCode: string
) {
    const code = normalizeInviteCode(inviteCode);

    const campaign = await prisma.campaign.findUnique({
        where: { inviteCode: code },
        include: { members: { select: { userId: true, role: true } } },
        omit: { aiInstructions: true, coverImage: true },
    });

    const rejected = checkJoinable(campaign, userId);

    if (rejected || !campaign)
        return rejected ?? failure(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const plan = await getUserPlan(campaign.dmUserId);

    await ensureDbUser(authUser);

    // the row lock serializes the join with code rotation, which updates the same row
    const member = await withCampaignRuntimeWrite(
        campaign.id,
        async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-join:${campaign.id}`}))`;

            const current = await tx.campaign.findUnique({
                where: { id: campaign.id },
                select: { inviteCode: true },
            });

            if (current?.inviteCode !== code)
                throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

            assertLimit(
                plan,
                'players',
                await tx.campaignMember.count({
                    where: {
                        campaignId: campaign.id,
                        role: CampaignRole.PLAYER,
                    },
                })
            );

            return tx.campaignMember.create({
                data: {
                    campaignId: campaign.id,
                    userId,
                    role: CampaignRole.PLAYER,
                },
                include: {
                    campaign: { select: { id: true, name: true } },
                    user: { select: PUBLIC_USER_SELECT },
                },
            });
        },
        { lock: 'no-key-update' }
    ).catch((error: unknown) => {
        // two joins of one user both pass the check above; the loser hits the unique key
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
        )
            return null;

        throw error;
    });

    if (!member) return failure(API_ERRORS.ALREADY_MEMBER, 400);

    await invalidateCampaignLists([
        userId,
        ...campaign.members.map((m) => m.userId),
    ]);

    return { ok: true as const, member };
}
