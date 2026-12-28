import { z } from 'zod';

import { withContentEffects } from './effects';
import { type Deps, type Ports, resolvePorts } from './operation-ports';
import { type Operation, prepareOperation } from './operation-prepare';
import { jsonContent } from './snapshot';

import 'server-only';
import { ALL_REFERENCE_KINDS } from '@/lib/cache/tags';
import { getTranslator } from '@/lib/i18n/translate/translator';
import type {
    AssistantActionDef,
    ConfirmationRule,
} from '@/lib/server/assistant/types';
import {
    contentOperationList,
    moduleContentOperations,
} from '@/lib/server/content/operations/module-operations';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { contentOperationSchema } from '@/lib/server/content/operations/service';
import { AI_HIDDEN_RULE_SECTIONS } from '@/lib/server/content/schema/ai-rule-sections';
import { pageSourceDiff } from '@/lib/server/templates/sync/page-diff';
import { rulesetPatchSchemaFor } from '@/lib/utils/rules/schema';
import { ALL_SECTIONS } from '@/lib/utils/rules/section-registry';
import type { SourceDiff } from '@/types/campaign/campaigns';

// until stage 6: campaign mechanics more than double the schema a model reads
const AI_RULE_SECTIONS = Object.fromEntries(
    Object.entries(ALL_SECTIONS).filter(
        ([name]) => !AI_HIDDEN_RULE_SECTIONS.includes(name)
    )
);

const inputOf = (id: string) =>
    id === 'rules.update'
        ? z.object({ body: rulesetPatchSchemaFor(AI_RULE_SECTIONS) })
        : contentOperationSchema(id);

type ActionBase = Pick<
    AssistantActionDef,
    'id' | 'title' | 'description' | 'input' | 'need'
>;

const exportAction = (base: ActionBase): AssistantActionDef => ({
    ...base,
    effect: 'handoff',
    execute: async (caller) => ({
        // One canonical id retains the existing content:read grant. The browser
        // downloads raw bundles; tool history must never contain source notes.
        href: `/api/campaigns/${caller.actor.campaignId}/export`,
        reason: (await getTranslator(caller.locale, 'assistant'))(
            'handoffs.campaignExport'
        ),
    }),
});

const readAction = (
    base: ActionBase,
    operation: Operation,
    { invoke }: Ports
): AssistantActionDef => ({
    ...base,
    effect: 'read',
    execute: async (caller, raw) => {
        const input = raw as Record<string, unknown>;

        const data = await invoke(
            operation.id,
            caller.actor,
            input,
            caller.locale
        );

        return {
            data: jsonContent(
                operation.id === 'source.diff'
                    ? pageSourceDiff(
                          data as SourceDiff,
                          Number(input.offset),
                          Number(input.limit)
                      )
                    : data
            ),
            affected: [],
            warnings: [],
        };
    },
});

const confirmationOf = (operation: Operation): ConfirmationRule => {
    if (operation.id === 'rules.update') return 'campaign-settings';

    return operation.need.sessionOnly ||
        operation.id === 'spell-groups.remove-all-spells' ||
        moduleContentOperations()[operation.id]?.assistant?.confirm === 'always'
        ? 'always'
        : 'standard';
};

const writeAction = (
    base: ActionBase,
    operation: Operation,
    ports: Ports
): AssistantActionDef => ({
    ...base,
    effect: 'write',
    confirmation: confirmationOf(operation),
    prepare: async (caller, raw) =>
        ports.guard(caller.actor.campaignId, () =>
            prepareOperation(ports, operation, caller, raw)
        ),
    execute: async (ctx, input) =>
        withContentEffects(ctx, ALL_REFERENCE_KINDS, async () => {
            const data = await ports.invoke(
                operation.id,
                ctx.caller.actor,
                input,
                ctx.caller.locale
            );

            const report = data as { counts?: { error: number } };

            const t = await getTranslator(ctx.caller.locale, 'assistant');

            return {
                data: jsonContent(data),
                affected: [
                    {
                        domain: 'content',
                        id: ctx.caller.actor.campaignId,
                        name: t(`operations.${operation.id}`),
                    },
                ],
                warnings:
                    operation.id === 'content.import' && report?.counts?.error
                        ? [t('warnings.importPartialDone')]
                        : [],
            };
        }),
});

const importPreviewAction = ({ invoke }: Ports): AssistantActionDef => ({
    id: 'content.import-preview',
    title: 'Check import',
    description: 'Dry run without writing or an intent',
    input: contentOperationSchema('content.import'),
    need: CONTENT_OPERATIONS['content.import'].need,
    effect: 'read',
    execute: async (caller, raw) => {
        const input = contentOperationSchema('content.import').parse(raw);

        return {
            data: jsonContent(
                await invoke(
                    'content.import',
                    caller.actor,
                    {
                        ...input,
                        body: {
                            ...CONTENT_OPERATIONS['content.import'].body.parse(
                                input.body
                            ),
                            dryRun: true,
                        },
                    },
                    caller.locale
                )
            ),
            affected: [],
            warnings: [],
        };
    },
});

export function createContentOperationActions(
    deps: Deps = {}
): AssistantActionDef[] {
    const ports = resolvePorts(deps);

    const actions = contentOperationList().map(
        (operation): AssistantActionDef => {
            const base = {
                id: operation.id,
                title: operation.summary,
                description: operation.description,
                input: inputOf(operation.id),
                need: operation.need,
            };

            if (operation.id === 'campaign.export') return exportAction(base);

            if (operation.method === 'GET')
                return readAction(base, operation, ports);

            return writeAction(base, operation, ports);
        }
    );

    return [...actions, importPreviewAction(ports)];
}
