import { contentMediaHandoff } from './media';
import type { Ports } from './operation-ports';
import { operationPreview } from './operation-preview';
import { jsonContent, snapshotHash } from './snapshot';
import {
    selectionDigest,
    sourceChangesRules,
    sourceLinks,
    type SourceSelection,
} from './source-preview';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { getTranslator } from '@/lib/i18n/translate/translator';
import type {
    ActionPreview,
    AssistantCaller,
    EffectDescription,
    JsonValue,
    PreparedPreview,
    TargetRef,
} from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { translateImportReport } from '@/lib/server/content/import/translate-report';
import { moduleContentOperations } from '@/lib/server/content/operations/module-operations';
import {
    CONTENT_OPERATIONS,
    type ContentOperation,
} from '@/lib/server/content/operations/operations';
import { MODULE_CONTENT_TABLES } from '@/lib/utils/rules/systems/content-tables';
import type { ImportReport } from '@/types/content/import';

export type Operation = ContentOperation;

type Caller = AssistantCaller;

type Translate = Awaited<ReturnType<typeof getTranslator>>;

type Draft = {
    target: TargetRef;
    targets: TargetRef[];
    changes: ActionPreview['changes'];
    effects: EffectDescription[];
    warnings: string[];
};

type PrepareScope = {
    operation: Operation;
    caller: Caller;
    input: Record<string, unknown>;
    t: Translate;
    label: string;
    draft: Draft;
};

async function applySourceDraft(
    ports: Ports,
    { caller, t, draft }: PrepareScope,
    body: unknown
): Promise<SourceSelection> {
    const selection = await ports.sourcePreview(caller.actor, body);

    draft.targets = selection.items.map((item) => ({
        domain: item.scope,
        id: item.key,
        name: item.name,
    }));
    draft.changes = selection.items.map((item, i) => ({
        target: draft.targets[i],
        path: '$record',
        before: jsonContent(item.before),
        after: jsonContent(item.after),
    }));
    draft.changes.push({
        target: draft.target,
        path: 'credits',
        before: selection.credits.before,
        after: selection.credits.after,
    });
    draft.effects = selection.items.map((item, i) => ({
        kind:
            item.status === 'deletedInSource'
                ? 'delete'
                : MODULE_CONTENT_TABLES.some(
                        (table) =>
                            table.key === item.scope && table.erasesProgress
                    )
                  ? 'erase-progress'
                  : 'update',
        targets: [draft.targets[i]],
        description: item.name,
    }));

    if (!draft.effects.length)
        draft.effects = [
            {
                kind: 'update',
                targets: [draft.target],
                description: t('effects.sourceMarks'),
            },
        ];

    draft.warnings.push(t('warnings.sourceApply'));

    return selection;
}

async function importDryRun(
    ports: Ports,
    { caller, input, t, draft }: PrepareScope,
    body: unknown
): Promise<ImportReport> {
    const parsed = CONTENT_OPERATIONS['content.import'].body.parse(body);

    if (parsed.dryRun)
        throw new ContentError(API_ERRORS.ASSISTANT_DRY_RUN_USE_PREVIEW, 400);

    for (const row of parsed.rows) {
        const handoff = contentMediaHandoff(String(input.kind), row);

        if (handoff)
            throw new ContentError(handoff, 422, [
                { code: 'UI_HANDOFF', path: [] },
            ]);
    }

    const report = (await ports.invoke(
        'content.import',
        caller.actor,
        { ...input, body: { ...parsed, dryRun: true } },
        null
    )) as ImportReport;

    const shown = translateImportReport(
        await getTranslator(caller.locale),
        report
    );

    draft.changes.push({
        target: draft.target,
        path: '$dryRun',
        before: null,
        after: jsonContent(shown),
    });
    draft.warnings.push(t('warnings.importPartial'), t('warnings.manualSetup'));

    return report;
}

function destructiveEffects({
    operation,
    t,
    label,
    draft,
}: PrepareScope): EffectDescription[] | null {
    if (
        operation.id === 'spells.delete-by-level' ||
        operation.id === 'spell-groups.remove-all-spells'
    )
        return [{ kind: 'delete', targets: draft.targets, description: label }];

    const erases =
        moduleContentOperations()[operation.id]?.assistant?.erasesProgress;

    if (erases)
        return [
            {
                kind: 'erase-progress',
                targets: draft.targets,
                description: t(erases),
            },
        ];

    return null;
}

export async function prepareOperation(
    ports: Ports,
    operation: Operation,
    caller: Caller,
    raw: unknown
): Promise<PreparedPreview> {
    const t = await getTranslator(caller.locale, 'assistant');

    const label = t(`operations.${operation.id}`);

    const input = raw as Record<string, unknown>;

    const target: TargetRef = {
        domain: 'content',
        id: caller.actor.campaignId,
        name: label,
    };

    const state = await ports.loadState(caller.actor, operation.id, input);

    const projected = operationPreview(operation.id, input, t, state);

    const draft: Draft = {
        target,
        targets: projected?.targets.length ? projected.targets : [target],
        changes: projected?.changes ?? [
            {
                target,
                path: '$operation',
                before: null,
                after: jsonContent(input),
            },
        ],
        effects: [],
        warnings: projected ? [...projected.warnings] : [],
    };

    draft.effects = [
        { kind: 'update', targets: draft.targets, description: label },
    ];

    const scope: PrepareScope = { operation, caller, input, t, label, draft };

    const preconditions: Record<string, JsonValue> = {
        basis: snapshotHash(
            await ports.basis(caller.actor, operation.id, input, state)
        ),
        input: jsonContent(input),
    };

    let newLinks: string[] | undefined;

    let changesRules = false;

    if (operation.id === 'source.apply') {
        const selection = await applySourceDraft(ports, scope, input.body);

        newLinks = sourceLinks(selection);
        changesRules = sourceChangesRules(selection);
        preconditions.selection = jsonContent({
            ...selection,
            items: selection.items.map(({ held: _held, ...item }) => item),
        });
    } else if (operation.id === 'source.apply-safe') {
        const selection = await ports.sourcePreview(caller.actor, 'safe');

        newLinks = sourceLinks(selection);
        changesRules = sourceChangesRules(selection);
        // a digest: a whole template update does not fit the intent
        preconditions.selection = selectionDigest(selection);
    } else if (operation.id === 'content.import')
        preconditions.report = jsonContent(
            await importDryRun(ports, scope, input.body)
        );
    else draft.effects = destructiveEffects(scope) ?? draft.effects;

    if (operation.id !== 'content.import')
        preconditions.selection ??= jsonContent(null);

    return {
        summary: label,
        targets: draft.targets,
        changes: draft.changes,
        warnings: draft.warnings,
        effects: draft.effects,
        preconditions,
        newLinks:
            newLinks ??
            (await ports.importLinks(caller.actor, operation.id, input)),
        changesRules,
    };
}
