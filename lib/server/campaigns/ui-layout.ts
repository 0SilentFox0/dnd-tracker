import { after } from 'next/server';
import { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { BATTLE_UI_EVENT, battleChannelName } from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';
import { ContentError } from '@/lib/utils/api/content-error';
import { layoutIssues } from '@/lib/utils/battle/hud-layout';
import { readUiLayout } from '@/lib/utils/battle/hud-layout/read';
import { jsonContentInput } from '@/lib/utils/common/records/json';
import type { UiLayoutSave, UiLayoutView } from '@/types/battle/interface';

export const uiViewOf = (row: {
    uiLayout: unknown;
    uiVersion: number;
}): UiLayoutView => ({
    version: row.uiVersion,
    layout: readUiLayout(row.uiLayout),
});

export async function readCampaignUi(
    campaignId: string
): Promise<UiLayoutView> {
    const row = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { uiLayout: true, uiVersion: true },
    });

    if (!row) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    return uiViewOf(row);
}

async function announce(campaignId: string, view: UiLayoutView) {
    const battles = await prisma.battleScene.findMany({
        where: { campaignId, status: { not: BattleStatus.COMPLETED } },
        select: { id: true },
    });

    await Promise.all(
        battles.map(({ id }) =>
            safePusherTrigger(
                pusherServer,
                battleChannelName(id),
                BATTLE_UI_EVENT,
                view,
                { action: 'battle interface' }
            )
        )
    );
}

export async function saveCampaignUi(
    campaignId: string,
    { baseVersion, layout }: UiLayoutSave
): Promise<UiLayoutView> {
    const issues = layoutIssues(layout?.battle?.blocks ?? {});

    if (issues.length)
        throw new ContentError(API_ERRORS.UI_LAYOUT_INVALID, 400, issues);

    const { count } = await prisma.campaign.updateMany({
        where: { id: campaignId, uiVersion: baseVersion },
        data: {
            uiLayout: layout ? jsonContentInput(layout) : Prisma.DbNull,
            uiVersion: { increment: 1 },
        },
    });

    if (!count) throw new ContentError(API_ERRORS.UI_LAYOUT_CONFLICT, 409);

    const view = uiViewOf({ uiLayout: layout, uiVersion: baseVersion + 1 });

    after(() => announce(campaignId, view));

    return view;
}
