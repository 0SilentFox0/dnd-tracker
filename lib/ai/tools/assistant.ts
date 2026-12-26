import { z } from 'zod';

import { authorizeDiscovery, callerOf } from './assistant-caller';
import { assistantRejectTool, assistantStatusTool } from './assistant-status';
import { defineTool } from './define';
import { project } from './projection';
import { toolRequestId, writeRequestId } from './request-key';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { API_TOKEN_SCOPES } from '@/lib/constants/platform/ai';
import { assistantRequestIdSchema } from '@/lib/schemas/ai/ai';
import { assistantCatalog } from '@/lib/server/assistant/catalog';
import { authorizeAssistant } from '@/lib/server/assistant/execution/authorize';
import { dispatchAction } from '@/lib/server/assistant/execution/execute';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { ContentError } from '@/lib/server/content/errors';
import { inputJsonSchema } from '@/lib/server/content/schema/json-schema';
import { windowOf } from '@/lib/utils/api/page-of';

export const assistantScopes = API_TOKEN_SCOPES.filter(
    (scope) => scope !== 'ai'
);

const actionId = z.string().min(1).max(120);

const page = {
    path: z.array(z.string().max(200)).max(30).default([]),
    offset: z.number().int().min(0).max(1000000).default(0),
    limit: z.number().int().min(1).max(20).default(20),
};

const request = z.strictObject({ actionId, input: z.unknown() });

const actionRequest = request.extend({
    requestId: assistantRequestIdSchema
        .optional()
        .describe(
            'Client idempotency key: retrying with the same key never applies the action twice.'
        ),
});

export const assistantCapabilitiesTool = defineTool({
    name: 'assistant_capabilities',
    effect: 'read',
    scopes: assistantScopes,
    title: 'Assistant capabilities',
    description:
        'Single catalog of the campaign actions available, with result type and review requirements.',
    input: z.strictObject({ offset: page.offset, limit: page.limit }),
    handler: async (ctx, { offset, limit }) => {
        const caller = callerOf(ctx);

        await authorizeDiscovery(caller);

        const actions = assistantCatalog.listActions(
            caller.actor,
            await loadRules(caller.actor.campaignId)
        );

        const { items: selected, ...window } = windowOf(actions, offset, limit);

        for (const action of selected)
            await authorizeAssistant(caller, action.need, 'prepare');

        return {
            items: selected.map(({ id, title, effect, need }) => ({
                id,
                title,
                effect,
                sessionOnly: !!need.sessionOnly,
            })),
            total: window.total,
            nextOffset: window.nextOffset,
        };
    },
});
export const assistantSchemaTool = defineTool({
    name: 'assistant_schema',
    effect: 'read',
    scopes: assistantScopes,
    title: 'Action schema',
    description:
        'Input schema of a canonical action; large schemas are read in pages via path/offset.',
    input: z.strictObject({ actionId, ...page }),
    handler: async (ctx, input) => {
        const caller = callerOf(ctx);

        const action = assistantCatalog.getAction(input.actionId);

        await authorizeAssistant(caller, action.need, 'prepare');

        return project(inputJsonSchema(action.input), input);
    },
});
export const assistantReadTool = defineTool({
    name: 'assistant_read',
    effect: 'read',
    scopes: assistantScopes,
    title: 'Read campaign',
    description:
        'Runs read or UI handoff only; writing through this tool is forbidden. Data is paginated.',
    input: request.extend(page),
    handler: async (ctx, input) => {
        const caller = callerOf(ctx);

        const action = assistantCatalog.getAction(input.actionId);

        if (action.effect !== 'read' && action.effect !== 'handoff')
            throw new ContentError(API_ERRORS.ASSISTANT_READ_CANNOT_WRITE, 403);

        const result = await dispatchAction(
            caller,
            {
                actionId: input.actionId,
                input: input.input,
                requestId: toolRequestId(ctx),
            },
            ctx.abortSignal
        );

        return result.kind === 'result'
            ? {
                  ...result,
                  result: {
                      ...result.result,
                      data: project(result.result.data, input),
                  },
              }
            : result;
    },
});
export const assistantActionTool = defineTool({
    name: 'assistant_action',
    effect: 'destructive',
    scopes: assistantScopes,
    title: 'Prepare action',
    description:
        'Calls the single dispatcher with review/auto policy. Pending and handoff do not mean the change was made; confirmation is by a human in the UI only.',
    input: actionRequest,
    handler: async (ctx, { requestId, ...input }) =>
        dispatchAction(
            callerOf(ctx),
            { ...input, requestId: await writeRequestId(ctx, requestId) },
            ctx.abortSignal
        ),
});
export const ASSISTANT_TOOLS = [
    assistantCapabilitiesTool,
    assistantSchemaTool,
    assistantReadTool,
    assistantActionTool,
    assistantStatusTool,
    assistantRejectTool,
];
