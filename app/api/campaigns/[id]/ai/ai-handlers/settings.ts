import { NextResponse } from 'next/server';

import { guarded } from '@/lib/ai/guarded';
import { getAiSettings, saveAiSettings } from '@/lib/ai/settings';
import { AI_BODY_LIMITS } from '@/lib/constants/ai';
import { aiSettingsSchema } from '@/lib/schemas/ai';
import { requireDM } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/parse-body';

export const getSettingsHandler = (campaignId: string) =>
    guarded(
        'get ai settings',
        () => requireDM(campaignId),
        async () => NextResponse.json(await getAiSettings(campaignId))
    );

export const putSettingsHandler = (req: Request, campaignId: string) =>
    guarded(
        'save ai settings',
        () => requireDM(campaignId),
        async () => {
            const body = await parseBody(aiSettingsSchema, req, undefined, {
                maxBytes: AI_BODY_LIMITS.settings,
            });

            if (body instanceof NextResponse) return body;

            return NextResponse.json(
                await saveAiSettings(
                    campaignId,
                    body.instructions.trim() || null
                )
            );
        }
    );
