import {
    CAMPAIGN_HANDLERS,
    listTemplatesResult,
    onboardingResult,
} from './handlers';
import { need } from './shared';
import { loadCampaignState } from './state';

import '@/lib/server/systems/registry';
import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { actionResult } from '@/lib/server/assistant/json';
import { resultLabel } from '@/lib/server/assistant/result-labels';
import type { ActionResult } from '@/lib/server/assistant/types';
import {
    assertFingerprint,
    operationHandler,
} from '@/lib/server/common/action-service';
import { assertCan } from '@/lib/server/content/access';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/access/actor';

const READ_OPERATIONS: readonly string[] = [
    'status',
    'instructions',
    'members',
    'templates',
    'export',
    'onboarding',
];

const SESSION_ONLY_OPERATIONS: readonly string[] = [
    'create',
    'clone',
    'delete',
    'template.save',
    'template.update',
];

export const isReadCampaignOperation = (operation: string) =>
    READ_OPERATIONS.includes(operation);

export const isSessionOnlyCampaignOperation = (operation: string) =>
    SESSION_ONLY_OPERATIONS.includes(operation);

const NO_BUMP_OPERATIONS = new Set([
    'create',
    'clone',
    'delete',
    'template.save',
    'instructions.set',
    'members.remove',
]);

export async function runCampaignOperation(
    actor: Actor,
    operation: string,
    input: Record<string, unknown>,
    expected?: string,
    locale: Locale = DEFAULT_LOCALE
): Promise<ActionResult> {
    const campaignResult = actionResult(
        'campaign',
        resultLabel(locale, 'campaign')
    );

    const read = isReadCampaignOperation(operation);

    assertCan(actor, need(!read, isSessionOnlyCampaignOperation(operation)));

    const base = { actor, input, locale, result: campaignResult };

    if (operation === 'templates') return listTemplatesResult(base);

    if (operation === 'onboarding') return onboardingResult(base);

    return withCampaignContentWrite(
        actor.campaignId,
        async () => {
            const loaded = await loadCampaignState(actor, operation, input);

            assertFingerprint(
                loaded.state,
                expected,
                API_ERRORS.ASSISTANT_CAMPAIGN_SETTINGS_CHANGED
            );

            const handler = operationHandler(
                CAMPAIGN_HANDLERS,
                operation,
                API_ERRORS.ASSISTANT_UNKNOWN_CAMPAIGN_ACTION
            );

            return handler({ ...base, loaded });
        },
        { bump: !read && !NO_BUMP_OPERATIONS.has(operation) }
    );
}
