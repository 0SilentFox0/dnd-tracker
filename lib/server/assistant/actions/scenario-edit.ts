import type { AssistantWriteAction } from '../types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { proposeScenarioEditSchema } from '@/lib/schemas/ai/ai';
import { readAcquaintancesEnabled } from '@/lib/server/acquaintances/store';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import {
    scenarioFingerprint,
    scenarioResult,
    scenarioState,
} from '@/lib/server/scenario/action-service';
import { applyScenarioOps } from '@/lib/server/scenario/apply-ops';
import { readContentStrict } from '@/lib/server/scenario/page-store';
import { externalLinks } from '@/lib/utils/ai/external-links';
import { jsonContent } from '@/lib/utils/common/records/json';
import { resolveAiOps } from '@/lib/utils/scenario/ai/ai-ops';

export const SCENARIO_EDIT_ACTION: AssistantWriteAction = {
    id: 'scenario.propose-edit',
    title: 'Edit scenario',
    description:
        'Edits the scenario through the existing proposal writer after review',
    input: proposeScenarioEditSchema,
    need: { access: 'dm', scope: 'scenario:write' },
    effect: 'write',
    confirmation: 'always',
    prepare: (caller, raw) =>
        withCampaignRuntimeWrite(caller.actor.campaignId, async () => {
            const input = proposeScenarioEditSchema.parse(raw);

            const state = await scenarioState(
                caller.actor,
                input.pageId,
                input.ops
            );

            const page = state.page;

            if (!page)
                throw new ContentError(API_ERRORS.SCENARIO_PAGE_NOT_FOUND, 404);

            if (
                input.ops.some((o) => o.op === 'createAcquaintance') &&
                !(await readAcquaintancesEnabled(caller.actor.campaignId))
            )
                throw new ContentError(API_ERRORS.ACQUAINTANCES_DISABLED, 403);

            const resolved = resolveAiOps(
                readContentStrict(page.content),
                input.ops,
                await getTranslator(caller.locale, 'assistant')
            );

            if (!resolved.ok)
                throw new ContentError(
                    resolved.error.message,
                    422,
                    undefined,
                    resolved.error.params
                );

            const target = {
                domain: 'scenario',
                id: input.pageId,
                name: page.title,
            };

            return {
                summary: input.summary,
                targets: [target],
                changes: [
                    {
                        target,
                        path: 'ops',
                        before: null,
                        after: jsonContent(resolved.ops),
                    },
                ],
                warnings: [],
                preconditions: { fingerprint: scenarioFingerprint(state) },
                effects: [
                    {
                        kind: 'update',
                        targets: [target],
                        description: input.summary,
                    },
                ],
                savedLinks: [...externalLinks(page.content)],
            };
        }),
    execute: async (ctx, raw) => {
        const input = proposeScenarioEditSchema.parse(raw);

        const state = await scenarioState(
            ctx.caller.actor,
            input.pageId,
            input.ops
        );

        const page = state.page;

        if (!page)
            throw new ContentError(API_ERRORS.SCENARIO_PAGE_NOT_FOUND, 404);

        const resolved = resolveAiOps(
            readContentStrict(page.content),
            input.ops,
            await getTranslator(ctx.caller.locale, 'assistant')
        );

        if (!resolved.ok)
            throw new ContentError(
                resolved.error.message,
                422,
                undefined,
                resolved.error.params
            );

        const written = await applyScenarioOps(ctx.db, {
            campaignId: ctx.caller.actor.campaignId,
            userId: ctx.caller.actor.userId,
            pageId: input.pageId,
            ops: resolved.ops,
        });

        if (!written.ok) throw new ContentError(written.error, written.status);

        return scenarioResult(
            { page: written.page },
            undefined,
            ctx.caller.locale
        );
    },
};
