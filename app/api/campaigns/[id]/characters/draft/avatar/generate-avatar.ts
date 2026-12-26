import { NextResponse } from 'next/server';
import { z } from 'zod';

import { guardDraftAi, limitDraftAi } from '../draft-ai-guard';

import { AiImageError, generateAvatarImage } from '@/lib/ai/images/images';
import { pickDmImageModel } from '@/lib/ai/provider/dm-model';
import { aiSettingOf } from '@/lib/ai/setting';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

const requestSchema = z.object({
    name: z.string().trim().min(1).max(100),
    race: z.string().max(100),
    archetype: z.enum(HERO_KINDS),
    class: z.string().max(100),
});

export async function generateDraftAvatar(
    request: Request,
    campaignId: string
): Promise<NextResponse> {
    const guard = await guardDraftAi(campaignId, 'aiImages');

    if (guard instanceof NextResponse) return guard;

    const data = await parseBody(requestSchema, request);

    if (data instanceof NextResponse) return data;

    const limited = await limitDraftAi(
        campaignId,
        guard.userId,
        'draft-avatar'
    );

    if (limited) return limited;

    const picked = await pickDmImageModel(campaignId);

    if (!picked)
        return errorResponse(API_ERRORS.AI_NOT_CONFIGURED_FOR_PLAYERS, 400);

    const { portrait } = aiSettingOf(guard.rules);

    const prompt = `${portrait}: ${data.name}, a ${data.race} ${data.class} (${data.archetype}). Head-and-shoulders bust, dramatic painterly lighting, no text, no letters, no watermark.`;

    try {
        return NextResponse.json(
            await generateAvatarImage({
                campaignId,
                userId: picked.userId,
                prompt,
                provider: picked.provider,
                model: picked.model,
                abortSignal: request.signal,
            })
        );
    } catch (error) {
        if (error instanceof AiImageError)
            return errorResponse(error.message, error.status);

        throw error;
    }
}
