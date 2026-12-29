import { z } from 'zod';

import { assertScope, liveAccess, loadDmBattle } from './access';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BATTLE_LOG_RECENT_EVENTS } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { battleActionInput } from '@/lib/server/assistant/actions/battle-actions';
import { actionResult } from '@/lib/server/assistant/json';
import { resultLabel } from '@/lib/server/assistant/result-labels';
import type { ActionResult } from '@/lib/server/assistant/types';
import { battleRecord } from '@/lib/server/battles/record/service';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/access/actor';
import { pageOf } from '@/lib/utils/api/page-of';
import { toBattleResponse } from '@/lib/utils/battle/pipeline/battle-response';
import {
    loadAllEvents,
    loadEventsBefore,
    loadRecentEvents,
} from '@/lib/utils/battle/store/history';
import { summarizeBattle } from '@/lib/utils/battle/view/summary';
import { parseRules } from '@/lib/utils/rules/schema';

type ResultFn = ReturnType<typeof actionResult>;

async function listBattles(
    result: ResultFn,
    campaignId: string,
    operation: string,
    body: unknown
) {
    const page = parseInput(
        z
            .object({
                offset: z.number().int().min(0).default(0),
                limit: z.number().int().min(1).max(100).default(30),
            })
            .strict(),
        body
    );

    const rows = await prisma.battleScene.findMany({
        where: {
            campaignId,
            ...(operation === 'active' && { status: 'active' }),
        },
        orderBy: { createdAt: 'desc' },
        skip: page.offset,
        take: page.limit + 1,
        select: { id: true, name: true, status: true, version: true },
    });

    const { items, nextOffset } = pageOf(rows, page.offset, page.limit);

    return result({ items, nextOffset }, campaignId);
}

async function readBalance(
    result: ResultFn,
    campaignId: string,
    operation: string,
    body: unknown
) {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { rules: true },
    });

    if (!campaign) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    return result(
        await battleBalance(
            campaignId,
            operation === 'balance' ? body : undefined,
            parseRules(campaign.rules)
        ),
        campaignId
    );
}

async function readDmBattle(
    result: ResultFn,
    actor: Actor,
    operation: string,
    battleId: string
) {
    const loaded = await loadDmBattle(actor, battleId);

    if (operation === 'summary')
        return result(
            summarizeBattle(
                await loadAllEvents(prisma, loaded.scene.id),
                loaded.participants,
                loaded.meta.rules
            ),
            loaded.scene.id
        );

    return result(
        toBattleResponse(
            loaded,
            loaded.scene,
            loaded.participants,
            loaded.pending,
            {
                mode: 'full',
                entries: await loadRecentEvents(
                    prisma,
                    loaded.scene.id,
                    BATTLE_LOG_RECENT_EVENTS
                ),
            },
            { isDM: loaded.isDM }
        ),
        loaded.scene.id
    );
}

export async function readBattleAction(
    actor: Actor,
    operation: string,
    raw: unknown,
    locale: Locale = DEFAULT_LOCALE
): Promise<ActionResult> {
    const result = actionResult('battles', resultLabel(locale, 'battle'));

    const dmLoaded = operation === 'summary' || operation === 'get';

    if (dmLoaded) assertScope(actor, false);
    else await liveAccess(actor, false);

    const value = parseInput(battleActionInput, raw);

    const campaignId = actor.campaignId;

    if (operation === 'list' || operation === 'active')
        return listBattles(result, campaignId, operation, value.body);

    if (operation === 'balance.get' || operation === 'balance')
        return readBalance(result, campaignId, operation, value.body);

    if (!value.battleId)
        throw new ContentError(API_ERRORS.BATTLE_ID_REQUIRED, 400);

    if (dmLoaded) return readDmBattle(result, actor, operation, value.battleId);

    if (operation === 'version') {
        const row = await battleRecord(campaignId, value.battleId, {
            id: true,
            version: true,
        });

        return result({ version: row.version }, row.id);
    }

    if (operation === 'audio.get') {
        const row = await battleRecord(campaignId, value.battleId, {
            id: true,
            audio: true,
        });

        return result({ audio: row.audio }, row.id);
    }

    const row = await battleRecord(campaignId, value.battleId, { id: true });

    if (operation === 'events') {
        const page = parseInput(
            z
                .object({
                    before: z.number().int().min(1),
                    limit: z.number().int().min(1).max(100).default(30),
                })
                .strict(),
            value.body
        );

        return result(await loadEventsBefore(prisma, row.id, page), row.id);
    }

    throw new ContentError(API_ERRORS.BATTLE_UNKNOWN_OPERATION, 404);
}

export async function battleBalance(
    campaignId: string,
    input: unknown | undefined,
    rules: import('@/lib/utils/rules').Ruleset
) {
    if (input === undefined)
        return (
            await import('@/lib/server/battles/balance/balance-get')
        ).getBalancePayload(campaignId, rules);

    const { balanceSchema } = await import(
        '@/lib/server/battles/balance/balance-schema'
    );

    return (
        await import('@/lib/server/battles/balance/balance-post')
    ).postBalanceResponse(campaignId, parseInput(balanceSchema, input), rules);
}
