import { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CLASSIC_DICE_STYLE,
    type UserDiceImageContentType,
} from '@/lib/constants/media/dice-style';
import { prisma } from '@/lib/db';
import {
    assertFeature,
    getUserPlan,
    getUserPlans,
} from '@/lib/server/billing/entitlements';
import { userDiceImages } from '@/lib/supabase/storage/user-dice-image-storage';
import { hasFeature } from '@/lib/utils/billing/plan';
import { parseStoredDiceStyle } from '@/lib/utils/dice-style/parse';
import { isStandardDiceStyle } from '@/lib/utils/dice-style/presets';
import type { Result } from '@/types/common';
import type { CampaignDiceStyles, DiceStyle } from '@/types/media/dice-style';
import type { SlideUploadTicket } from '@/types/media/show';

const toJson = (style: DiceStyle): Prisma.InputJsonObject => ({ ...style });

const STALE_AFTER_MS = 10 * 60 * 1000;

export async function getUserDiceStyle(
    userId: string
): Promise<DiceStyle | null> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { diceStyle: true },
    });

    const style = parseStoredDiceStyle(user?.diceStyle);

    if (!style || isStandardDiceStyle(style)) return style;

    // a lapsed plan keeps the stored style but must not render it
    return hasFeature(await getUserPlan(userId), 'customDice')
        ? style
        : CLASSIC_DICE_STYLE;
}

export async function saveUserDiceStyle(
    userId: string,
    style: DiceStyle
): Promise<Result<DiceStyle>> {
    if (style.imageUrl !== null && !userDiceImages.ownedPath(userId, style.imageUrl))
        return { ok: false, message: API_ERRORS.INVALID_BODY };

    if (!isStandardDiceStyle(style))
        assertFeature(await getUserPlan(userId), 'customDice');

    const result = await prisma.user.updateMany({
        where: { id: userId },
        data: { diceStyle: toJson(style) },
    });

    if (result.count !== 1) return { ok: false, message: API_ERRORS.NOT_FOUND };

    await removeUserDiceImages(userId, savedImageName(userId, style.imageUrl));

    return { ok: true, value: style };
}

const savedImageName = (userId: string, url: string | null) => {
    const path = url ? userDiceImages.ownedPath(userId, url) : null;

    return path ? path.slice(userId.length + 1) : null;
};

export async function removeUserDiceImages(
    userId: string,
    keep: string | null = null
): Promise<void> {
    try {
        const files = await userDiceImages.list(userId);

        await userDiceImages.removeNames(
            userId,
            files.map((f) => f.name).filter((name) => name !== keep)
        );
    } catch (e) {
        console.warn('[user-dice-images] cleanup failed', e);
    }
}

export async function clearUserDiceStyle(
    userId: string
): Promise<Result<{ ok: true }>> {
    const result = await prisma.user.updateMany({
        where: { id: userId },
        data: { diceStyle: Prisma.DbNull },
    });

    if (result.count !== 1) return { ok: false, message: API_ERRORS.NOT_FOUND };

    await removeUserDiceImages(userId);

    return { ok: true, value: { ok: true } };
}

export async function createUserDiceImageTicket(
    userId: string,
    contentType: UserDiceImageContentType
): Promise<Result<SlideUploadTicket>> {
    assertFeature(await getUserPlan(userId), 'customDice');

    return userDiceImages.createTicket(userId, contentType);
}

export async function commitUserDiceImage(
    userId: string,
    url: string
): Promise<Result<{ imageUrl: string }>> {
    assertFeature(await getUserPlan(userId), 'customDice');

    const path = userDiceImages.ownedPath(userId, url);

    if (!path) return { ok: false, message: API_ERRORS.INVALID_BODY };

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { diceStyle: true },
        });

        const keep = new Set([
            path.slice(userId.length + 1),
            savedImageName(userId, parseStoredDiceStyle(user?.diceStyle)?.imageUrl ?? null),
        ]);

        const stale = (await userDiceImages.list(userId))
            .filter((f) => !keep.has(f.name) && Date.now() - f.createdAt > STALE_AFTER_MS)
            .map((f) => f.name);

        await userDiceImages.removeNames(userId, stale);
    } catch (e) {
        console.warn('[user-dice-images] stale cleanup failed', e);
    }

    return { ok: true, value: { imageUrl: url } };
}

export async function getCampaignDiceStyles(
    campaignId: string
): Promise<CampaignDiceStyles | null> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { dmUserId: true },
    });

    if (!campaign) return null;

    const users = await prisma.user.findMany({
        where: {
            OR: [
                { id: campaign.dmUserId },
                { campaignMembers: { some: { campaignId } } },
            ],
        },
        select: { id: true, diceStyle: true },
    });

    const plans = await getUserPlans(users.map((u) => u.id));

    const styles: Record<string, DiceStyle> = {};

    for (const u of users) {
        const style = parseStoredDiceStyle(u.diceStyle);

        if (!style) continue;

        const locked =
            !isStandardDiceStyle(style) &&
            !hasFeature(plans.get(u.id) ?? 'free', 'customDice');

        if (!locked) styles[u.id] = style;
    }

    return { dmUserId: campaign.dmUserId, styles };
}
