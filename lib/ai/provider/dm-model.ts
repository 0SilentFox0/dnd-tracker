import type { LanguageModel } from 'ai';

import 'server-only';
import {
    type ImageModelChoice,
    pickUserImageModel,
} from '@/lib/ai/images/model';
import {
    AiKeyUnreadableError,
    loadApiKey,
} from '@/lib/ai/provider/credentials';
import { createModel } from '@/lib/ai/provider/providers';
import {
    AI_IMAGE_MODELS,
    AI_MODELS,
    AI_PROVIDERS,
    type AiModelOption,
    type AiProvider,
} from '@/lib/constants/platform/ai';
import { prisma } from '@/lib/db';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { hasFeature } from '@/lib/utils/billing/plan';

// the owner: the plan is theirs, and a co-DM's key is never spent for the campaign
async function findDm(campaignId: string): Promise<{ userId: string } | null> {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { dmUserId: true },
    });

    return campaign && { userId: campaign.dmUserId };
}

type AiTier = AiModelOption['tier'];

export interface DmTextModelChoice {
    model: LanguageModel;
    provider: AiProvider;
    modelId: string;
}

// keys belong to users; a player's request runs on the campaign owner's key
async function pickDmModel(
    campaignId: string,
    tier: AiTier
): Promise<DmTextModelChoice | null> {
    const dm = await findDm(campaignId);

    if (!dm) return null;

    for (const provider of AI_PROVIDERS) {
        try {
            const key = await loadApiKey(dm.userId, provider);

            const option = AI_MODELS[provider].find((m) => m.tier === tier);

            if (key && option)
                return {
                    model: createModel(provider, key, option.id),
                    provider,
                    modelId: option.id,
                };
        } catch (error) {
            if (!(error instanceof AiKeyUnreadableError)) throw error;
        }
    }

    return null;
}

export async function pickDmTextModel(
    campaignId: string
): Promise<LanguageModel | null> {
    return (await pickDmModel(campaignId, 'fast'))?.model ?? null;
}

export const pickDmSmartTextModel = (campaignId: string) =>
    pickDmModel(campaignId, 'smart');

export async function readDmSmartAvailability(
    campaignId: string
): Promise<boolean> {
    const dm = await findDm(campaignId);

    if (!dm) return false;

    const keys = await prisma.aiCredential.findMany({
        where: { userId: dm.userId },
        select: { provider: true },
    });

    const has = new Set(keys.map((k) => k.provider));

    return AI_PROVIDERS.some(
        (p) => has.has(p) && AI_MODELS[p].some((m) => m.tier === 'smart')
    );
}

export async function pickDmImageModel(
    campaignId: string
): Promise<(ImageModelChoice & { userId: string }) | null> {
    const dm = await findDm(campaignId);

    if (!dm) return null;

    const { choice } = await pickUserImageModel(dm.userId);

    return choice && { ...choice, userId: dm.userId };
}

/** What the DM's plan and saved keys allow; keys are only looked up, never decrypted. */
export async function readDmAiAvailability(
    campaignId: string
): Promise<{ text: boolean; image: boolean }> {
    const plan = await getCampaignPlan(campaignId);

    if (!hasFeature(plan, 'aiAssistant')) return { text: false, image: false };

    const dm = await findDm(campaignId);

    if (!dm) return { text: false, image: false };

    const keys = await prisma.aiCredential.findMany({
        where: { userId: dm.userId },
        select: { provider: true },
    });

    const has = new Set(keys.map((k) => k.provider));

    return {
        text: AI_PROVIDERS.some(
            (p) => has.has(p) && AI_MODELS[p].some((m) => m.tier === 'fast')
        ),
        image:
            hasFeature(plan, 'aiImages') &&
            Object.entries(AI_IMAGE_MODELS).some(
                ([p, models]) => has.has(p) && models.length > 0
            ),
    };
}
