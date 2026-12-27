import { callerOf } from './assistant-caller';
import { defineTool } from './define';
import { readAlias } from './read-alias';
import { writeRequestId } from './request-key';

import 'server-only';
import { assistantRequestIdSchema } from '@/lib/schemas/ai/ai';
import { proposeMechanicSchema } from '@/lib/server/assistant/actions/mechanic-draft';
import { dispatchAction } from '@/lib/server/assistant/execution/execute';
import { mechanicGuideInput } from '@/lib/server/assistant/reads/mechanic-guide';

export const mechanicGuideTool = defineTool({
    name: 'mechanic_guide',
    scopes: ['content:read'],
    title: 'Custom mechanic guide',
    description:
        'What a new table rule may consist of in this campaign: triggers, effects, variables, scales, forbidden fields, examples. Call before propose_mechanic.',
    input: mechanicGuideInput,
    handler: readAlias('rules.mechanic-guide'),
});

export const proposeMechanicTool = defineTool({
    name: 'propose_mechanic',
    scopes: ['content:write'],
    title: 'Propose a custom mechanic',
    description:
        "Draft a new table rule (and, if needed, a scale) for the DM to read and confirm; it is added switched off. Only adds. Read mechanic_guide first; a rejected draft lists what to fix. Never write the rule's JSON in the chat.",
    input: proposeMechanicSchema.extend({
        requestId: assistantRequestIdSchema
            .optional()
            .describe(
                'Client idempotency key: retrying with the same key never creates a second proposal.'
            ),
    }),
    handler: async (ctx, { requestId, ...input }) =>
        dispatchAction(
            callerOf(ctx),
            {
                actionId: 'rules.propose-mechanic',
                input,
                requestId: await writeRequestId(ctx, requestId),
            },
            ctx.abortSignal
        ),
});
