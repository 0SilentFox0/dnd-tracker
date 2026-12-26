import type { Prisma } from '@prisma/client';
import { APICallError, generateText, RetryError } from 'ai';

import 'server-only';
import { aiErrorMessage } from '@/lib/ai/errors';
import { buildRetellPrompt, RETELL_MAX_CHARS } from '@/lib/ai/prompts/session-retell';
import { pickDmSmartTextModel } from '@/lib/ai/provider/dm-model';
import { getAiSettings } from '@/lib/ai/provider/settings';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { Locale } from '@/lib/i18n/config';
import { languageName } from '@/lib/i18n/locale/language-name';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { logger } from '@/lib/utils/common/logger';
import type { SessionSummary } from '@/types/campaign/sessions';

export class RetellError extends Error {
    constructor(
        readonly code: string,
        readonly status: number
    ) {
        super(code);
    }
}

export async function retellGameSession(
    campaignId: string,
    sessionId: string,
    locale: Locale,
    abortSignal?: AbortSignal
): Promise<NonNullable<SessionSummary['ai']>> {
    const row = await prisma.worldSession.findFirst({
        where: { id: sessionId, campaignId },
        select: { summary: true },
    });

    if (!row) throw new RetellError(API_ERRORS.WORLD_SESSION_NOT_FOUND, 404);

    const summary = row.summary as SessionSummary | null;

    if (!summary) throw new RetellError(API_ERRORS.SESSION_SUMMARY_MISSING, 409);

    const [choice, settings, translate] = await Promise.all([
        pickDmSmartTextModel(campaignId),
        getAiSettings(campaignId),
        getTranslator(locale),
    ]);

    if (!choice) throw new RetellError(API_ERRORS.AI_KEY_MISSING, 400);

    const prompt = buildRetellPrompt({
        summary,
        instructions: settings.instructions,
        language: languageName(locale),
        translate,
    });

    let text: string;

    try {
        ({ text } = await generateText({
            model: choice.model,
            prompt,
            abortSignal,
        }));
    } catch (error) {
        const cause = RetryError.isInstance(error) ? error.lastError : error;

        logger.error('[ai session retell]', {
            status: APICallError.isInstance(cause) ? cause.statusCode : 'error',
        });

        throw new RetellError(aiErrorMessage(error), 502);
    }

    const ai = {
        text: text.trim().slice(0, RETELL_MAX_CHARS),
        model: choice.modelId,
        at: new Date().toISOString(),
    };

    const stored: Prisma.InputJsonObject = { ...summary, ai };

    const { count } = await prisma.worldSession.updateMany({
        where: { id: sessionId, campaignId },
        data: { summary: stored },
    });

    if (!count) throw new RetellError(API_ERRORS.WORLD_SESSION_NOT_FOUND, 404);

    return ai;
}
