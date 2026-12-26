import { after } from 'next/server';
import { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import {
    BATTLE_UI_EVENT,
    battleChannelName,
    showChannelName,
} from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';
import { ContentError } from '@/lib/utils/api/content-error';
import { layoutIssues } from '@/lib/utils/battle/hud-layout';
import { readUiLayout } from '@/lib/utils/battle/hud-layout/read';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { jsonContentInput } from '@/lib/utils/common/records/json';
import { worldHud } from '@/lib/utils/world/hud-layout';
import type {
    UiLayoutSave,
    UiLayoutView,
    UiScreen,
} from '@/types/battle/interface';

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

async function screenChannels(campaignId: string, screen: UiScreen) {
    if (screen === 'world') return [showChannelName(campaignId)];

    const battles = await prisma.battleScene.findMany({
        where: { campaignId, status: { not: BattleStatus.COMPLETED } },
        select: { id: true },
    });

    return battles.map(({ id }) => battleChannelName(id));
}

async function announce(
    campaignId: string,
    screen: UiScreen,
    view: UiLayoutView
) {
    const channels = await screenChannels(campaignId, screen);

    await Promise.all(
        channels.map((channel) =>
            safePusherTrigger(pusherServer, channel, BATTLE_UI_EVENT, view, {
                action: `${screen} interface`,
            })
        )
    );
}

const issuesOf = (body: UiLayoutSave) =>
    body.screen === 'world'
        ? worldHud.layoutIssues(body.layout?.blocks ?? {})
        : layoutIssues(body.layout?.blocks ?? {});

/** The other screen's part is carried over raw: reading would «repair» it */
function withScreen(
    stored: unknown,
    { screen, layout }: UiLayoutSave
): Record<string, unknown> | null {
    const next: Record<string, unknown> =
        isRecord(stored) && stored.v === 1 ? { ...stored } : { v: 1 };

    if (layout) next[screen] = layout;
    else delete next[screen];

    return Object.keys(next).some((key) => key !== 'v') ? next : null;
}

export async function saveCampaignUi(
    campaignId: string,
    body: UiLayoutSave
): Promise<UiLayoutView> {
    const { baseVersion, screen } = body;

    const issues = issuesOf(body);

    if (issues.length)
        throw new ContentError(API_ERRORS.UI_LAYOUT_INVALID, 400, issues);

    const row = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { uiLayout: true, uiVersion: true },
    });

    if (!row) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    if (row.uiVersion !== baseVersion)
        throw new ContentError(API_ERRORS.UI_LAYOUT_CONFLICT, 409);

    const uiLayout = withScreen(row.uiLayout, body);

    const { count } = await prisma.campaign.updateMany({
        where: { id: campaignId, uiVersion: baseVersion },
        data: {
            uiLayout: uiLayout ? jsonContentInput(uiLayout) : Prisma.DbNull,
            uiVersion: { increment: 1 },
        },
    });

    if (!count) throw new ContentError(API_ERRORS.UI_LAYOUT_CONFLICT, 409);

    const view = uiViewOf({ uiLayout, uiVersion: baseVersion + 1 });

    after(() => announce(campaignId, screen, view));

    return view;
}
