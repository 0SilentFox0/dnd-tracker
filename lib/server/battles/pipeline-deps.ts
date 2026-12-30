import { after } from 'next/server';
import type { Prisma } from '@prisma/client';

import { getSessionUserId } from '@/lib/auth';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';
import type { BattleReadDeps } from '@/lib/server/battles/read/battle';
import { writeBattleAudioCommand } from '@/lib/server/battles/record/audio';
import {
    loadBattle,
    loadBattleAccess,
    loadBattleVersion,
} from '@/lib/server/battles/store/load-battle';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { withBattleWrite } from '@/lib/server/battles/write-lock';
import {
    afterContentCommit,
    createScopedDatabase,
} from '@/lib/server/content/write-context';
import { clearShowBattle } from '@/lib/server/show/show-store';
import {
    BATTLE_RATE_LIMITS,
    checkRateLimit,
} from '@/lib/utils/api/request/rate-limit';
import { redactionCtxOf } from '@/lib/utils/battle/pipeline/redaction-ctx';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError } from '@/lib/utils/battle/store';
import {
    loadAllEvents,
    loadEventsBefore,
    loadKnowledgeEvents,
    loadRecentEvents,
} from '@/lib/utils/battle/store/history';
import { summarizeKnowledge } from '@/lib/utils/battle/view/redaction/knowledge';

function recheckAccessWith(
    db: Parameters<typeof loadBattleAccess>[0]
): PipelineDeps['recheckAccess'] {
    return async (args) => {
        const access = await loadBattleAccess(db, args);

        return access && { isMember: access.isMember, isDM: access.isDM };
    };
}

/** A member costs one read by the unique key; only an outsider pays for the second, which keeps 404 apart from 403. */
const memberDenial: PipelineDeps['memberDenial'] = async ({
    battleId,
    campaignId,
    userId,
}) => {
    const member = await prisma.campaignMember.findUnique({
        where: { campaignId_userId: { campaignId, userId } },
        select: { id: true },
    });

    if (member) return null;

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { battles: { where: { id: battleId }, select: { id: true } } },
    });

    if (!campaign)
        return new BattleAccessError(404, API_ERRORS.CAMPAIGN_NOT_FOUND);

    return campaign.battles.length
        ? new BattleAccessError(403, API_ERRORS.FORBIDDEN)
        : new BattleAccessError(404, API_ERRORS.NOT_FOUND);
};

export const defaultPipelineDeps: PipelineDeps = {
    withWrite: withBattleWrite,
    memberDenial,
    recheckAccess: recheckAccessWith(prisma),
    getUserId: getSessionUserId,
    rateLimit: ({ userId, scope, battleId }) =>
        checkRateLimit({
            userId,
            scope,
            battleId,
            ...BATTLE_RATE_LIMITS[scope],
        }),
    loadBattle: (args) => loadBattle(prisma, args),
    loadVersion: (battleId) => loadBattleVersion(prisma, battleId),
    saveBattle: (before, outcome, write) =>
        saveBattle(prisma, before, outcome, write),
    loadRecentEvents: (battleId, limit) =>
        loadRecentEvents(prisma, battleId, limit),
    loadKnowledge: async (battleId) =>
        summarizeKnowledge(await loadKnowledgeEvents(prisma, battleId)),
    planAudio: (campaignId, battleId, cmd) => {
        afterContentCommit(() =>
            after(() =>
                writeBattleAudioCommand(campaignId, battleId, cmd).catch(
                    (error) =>
                        console.error(
                            '[battle-plan] audio command failed',
                            error
                        )
                )
            )
        );
    },
    afterResponse(task) {
        afterContentCommit(() => after(task));
    },
    onLeftActive(campaignId, battleId) {
        afterContentCommit(() =>
            after(() => clearShowBattle(campaignId, battleId))
        );
    },
    publish(messages) {
        afterContentCommit(() =>
            after(() =>
                Promise.all(
                    messages.map((m) =>
                        safePusherTrigger(
                            pusherServer,
                            m.channel,
                            m.event,
                            m.payload,
                            { action: 'battle mutation' }
                        )
                    )
                )
            )
        );
    },
};

export const defaultReadDeps: BattleReadDeps = {
    getUserId: getSessionUserId,
    loadAccess: (args) => loadBattleAccess(prisma, args),
    loadEventsBefore: (battleId, page) =>
        loadEventsBefore(prisma, battleId, page),
    loadAllEvents: (battleId) => loadAllEvents(prisma, battleId),
    loadRedactionCtx: async (args) => {
        const loaded = await loadBattle(prisma, args);

        return (
            loaded &&
            redactionCtxOf(
                loaded.meta,
                loaded.participants,
                loaded.isDM ? null : args.userId
            )
        );
    },
};

/** All store helpers, including saveBattle's transaction, reuse the intent connection. */
export function scopedPipelineDeps(tx: Prisma.TransactionClient): PipelineDeps {
    const db = createScopedDatabase(tx);

    return {
        ...defaultPipelineDeps,
        loadBattle: (args) => loadBattle(db, args),
        recheckAccess: recheckAccessWith(db),
        saveBattle: (before, outcome, write) =>
            saveBattle(db, before, outcome, write),
        loadRecentEvents: (battleId, limit) =>
            loadRecentEvents(db, battleId, limit),
        loadKnowledge: async (battleId) =>
            summarizeKnowledge(await loadKnowledgeEvents(db, battleId)),
    };
}
