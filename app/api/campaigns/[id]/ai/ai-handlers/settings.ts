import { NextResponse } from 'next/server';

import { guarded } from '@/lib/ai/guarded';
import { getAiSettings, saveAiSettings } from '@/lib/ai/provider/settings';
import { AI_BODY_LIMITS } from '@/lib/constants/platform/ai';
import { aiSettingsSchema } from '@/lib/schemas/ai/ai';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export const getSettingsHandler = (campaignId: string) =>
    guarded(
        'get ai settings',
        () => requireNonDemoDM(campaignId),
        async () => NextResponse.json(await getAiSettings(campaignId))
    );

export const putSettingsHandler = (req: Request, campaignId: string) =>
    guarded(
        'save ai settings',
        () => requireNonDemoDM(campaignId),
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
