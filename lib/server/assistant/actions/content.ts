import { z } from 'zod';

import type {
    ActionResult,
    AssistantActionDef,
    AssistantCaller,
    AssistantWriteAction,
    PreparedPreview,
    TargetRef,
} from '../types';
import { recordBasis, recordState } from './content-basis';
import {
    contentDeleteCascades,
    contentDependencies,
    contentIds,
} from './content-dependencies';
import { withContentEffects } from './content-effects';
import { contentMediaHandoff } from './content-media';
import { createContentOperationActions } from './content-operations';
import { createContentReadActions } from './content-reads';
import { jsonContent, snapshotHash } from './content-snapshot';
import { recordLinks } from './saved-links';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { dmPathOf } from '@/lib/constants/campaigns';
import { getTranslator } from '@/lib/i18n/translator';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import {
    createContent,
    getContent,
    listContent,
    removeAllContent,
    removeContent,
    updateContent,
} from '@/lib/server/content/service';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/actor';
import { NEED } from '@/lib/utils/api/need';
import { windowOf } from '@/lib/utils/api/page-of';
import { parseYoutubeId } from '@/lib/utils/audio/youtube-id';

const idSchema = z.string().min(1).max(200);

const empty = z.object({});

const querySchema = z.object({
    query: z.record(z.string(), z.string()).optional(),
    offset: z.number().int().min(0).default(0),
    limit: z.number().int().min(1).max(50).default(20),
});

export const contentResult = (
    data: unknown,
    affected: TargetRef[] = [],
    warnings: string[] = []
): ActionResult => ({ data: jsonContent(data), affected, warnings });

type Deps = {
    resources?: Partial<Record<string, AnyContentResource>>;
    snapshot?: (actor: Actor) => Promise<unknown>;
    /** Rows the write shows and stands on */
    rows?: (
        actor: Actor,
        kind: string,
        id: string | undefined,
        body: unknown
    ) => Promise<unknown>;
    guard?: <T>(campaignId: string, callback: () => Promise<T>) => Promise<T>;
};

function validatedBody(
    resource: AnyContentResource,
    body: unknown,
    update: boolean
) {
    const parsed = parseInput(
        update
            ? resource.schemas.update
            : (resource.schemas.apiCreate ?? resource.schemas.create),
        body
    ) as Record<string, unknown>;

    const media = contentMediaHandoff(resource.kind, parsed);

    if (media)
        throw new ContentError(media, 422, [
            { code: 'UI_HANDOFF', path: [], href: `/dm/${dmPathOf(resource.kind)}` },
        ]);

    // Explicit deterministic title prevents an oEmbed fetch while holding the tx.
    if (
        resource.kind === 'tracks' &&
        !update &&
        parsed.kind === 'youtube' &&
        parsed.title === undefined
    )
        parsed.title = `YouTube ${parseYoutubeId(String(parsed.url))}`;

    return parsed;
}

type Ports = {
    rows: NonNullable<Deps['rows']>;
    guard: NonNullable<Deps['guard']>;
};

type Verb = 'create' | 'update' | 'delete' | 'delete-all';

type WriteInput = { id?: string; data?: unknown; patch?: unknown };

type Scope = {
    kind: string;
    resource: AnyContentResource;
    base: { title: string; description: string; contentKind: string };
    target: (
        id: string,
        row?: Record<string, unknown>,
        label?: string
    ) => TargetRef;
};

const resolvePorts = (deps: Deps): Ports => ({
    rows: deps.rows ?? deps.snapshot ?? recordState,
    guard:
        deps.guard ??
        ((campaignId, callback) =>
            withCampaignRuntimeWrite(campaignId, callback)),
});

const createScope = (kind: string, resource: AnyContentResource): Scope => ({
    kind,
    resource,
    base: {
        title: resource.label,
        description: resource.description,
        contentKind: kind,
    },
    target: (id, row, label = resource.label) => ({
        domain: kind,
        id,
        name: String(row?.name ?? row?.title ?? label),
    }),
});

function readActions({ kind, resource, base }: Scope): AssistantActionDef[] {
    return [
        {
            ...base,
            id: `content.${kind}.get`,
            need: NEED.read(resource.access.item),
            input: z.object({ id: idSchema }),
            effect: 'read',
            execute: async (caller, input) =>
                contentResult(
                    await getContent(
                        resource,
                        caller.actor,
                        (input as { id: string }).id
                    )
                ),
        },
        {
            ...base,
            id: `content.${kind}.list`,
            need: NEED.read(resource.access.list),
            input: querySchema,
            effect: 'read',
            execute: async (caller, input) => {
                const { query, offset, limit } = querySchema.parse(input);

                const rows = await listContent(
                    resource,
                    caller.actor,
                    new URLSearchParams(query)
                );

                if (!Array.isArray(rows))
                    throw new ContentError(
                        API_ERRORS.ASSISTANT_LIST_INVALID,
                        500
                    );

                const window = windowOf(rows, offset, limit);

                return contentResult({
                    ...window,
                    items: window.items.map((row) => ({
                        id: row.id,
                        name: row.name ?? row.title,
                        ...Object.fromEntries(
                            resource.listFields.map((field) => [
                                field,
                                row[field],
                            ])
                        ),
                    })),
                });
            },
        },
    ];
}

async function prepareWrite(
    { kind, resource, target }: Scope,
    ports: Ports,
    verb: Verb,
    caller: AssistantCaller,
    input: unknown
): Promise<PreparedPreview> {
    const value = input as WriteInput;

    const deleting = verb.startsWith('delete');

    const t = await getTranslator(caller.locale, 'assistant');

    let before: Record<string, unknown> | null = null;

    if (value.id) {
        const row = await resource.find(caller.actor, value.id, 'write');

        if (!row) throw new ContentError(resource.notFound, 404);

        before = row as Record<string, unknown>;
    }

    const body =
        verb === 'create' || verb === 'update'
            ? validatedBody(resource, value.data ?? value.patch, verb === 'update')
            : null;

    const rows = await ports.rows(caller.actor, kind, value.id, body);

    const targets = [
        target(
            value.id ?? (verb === 'create' ? 'new' : 'all'),
            before ?? body ?? undefined,
            t(`contentKinds.${kind}`)
        ),
    ];

    const changes = body
        ? Object.entries(body).map(([path, after]) => ({
              target: targets[0],
              path,
              before: jsonContent(before?.[path]),
              after: jsonContent(after),
          }))
        : [
              {
                  target: targets[0],
                  path: '$record',
                  before: jsonContent(before ?? contentIds(rows, kind)),
                  after: null,
              },
          ];

    const dependencies = contentDependencies(rows, kind, value.id, body);

    changes.push({
        target: targets[0],
        path: '$dependencies',
        before: jsonContent(dependencies),
        after: jsonContent(dependencies),
    });

    if (deleting) {
        const ids = value.id ? [value.id] : contentIds(rows, kind);

        changes.push(...contentDeleteCascades(rows, kind, ids));
    }

    const summary = t('summary.content', {
        label: t(`contentKinds.${kind}`),
        verb,
    });

    return {
        summary,
        targets,
        changes,
        warnings: deleting ? [t('warnings.contentCascades')] : [],
        effects: [
            {
                kind:
                    verb === 'create'
                        ? 'create'
                        : verb === 'update'
                          ? 'update'
                          : 'delete',
                targets,
                description: summary,
            },
        ],
        preconditions: {
            basis: snapshotHash(recordBasis(rows, body)),
            before: snapshotHash(before),
            body: jsonContent(body),
        },
        savedLinks: recordLinks(resource, before),
    };
}

async function executeWrite(
    { resource, target }: Scope,
    verb: Verb,
    caller: AssistantCaller,
    input: unknown
): Promise<ActionResult> {
    const value = input as WriteInput;

    if (verb === 'create') {
        const created = (await createContent(
            resource,
            caller.actor,
            validatedBody(resource, value.data, false)
        )) as Record<string, unknown>;

        return contentResult(created, [target(String(created.id), created)]);
    }

    if (verb === 'update')
        return contentResult(
            await updateContent(
                resource,
                caller.actor,
                value.id!,
                validatedBody(resource, value.patch, true)
            ),
            [target(value.id!)]
        );

    if (verb === 'delete-all')
        return contentResult(
            { deleted: await removeAllContent(resource, caller.actor) },
            [target('all')]
        );

    await removeContent(resource, caller.actor, value.id!);

    return contentResult({ ok: true }, [target(value.id!)]);
}

function writeActions(scope: Scope, ports: Ports): AssistantWriteAction[] {
    const { kind, resource, base } = scope;

    const schemas = {
        create: z.object({
            data: resource.schemas.apiCreate ?? resource.schemas.create,
        }),
        update: z.object({ id: idSchema, patch: resource.schemas.update }),
        delete: z.object({ id: idSchema }),
        'delete-all': empty,
    };

    const verbs: Verb[] = [
        'create',
        'update',
        'delete',
        ...(resource.removeAll ? (['delete-all'] as const) : []),
    ];

    return verbs.map((verb) => ({
        ...base,
        id: `content.${kind}.${verb}`,
        need: verb === 'delete-all' ? NEED.writeAll : NEED.write,
        input: schemas[verb],
        effect: 'write',
        confirmation: verb.startsWith('delete') ? 'always' : 'standard',
        prepare: async (caller, input) =>
            ports.guard(caller.actor.campaignId, () =>
                prepareWrite(scope, ports, verb, caller, input)
            ),
        execute: async (ctx, input) =>
            withContentEffects(ctx, resource.invalidates, () =>
                executeWrite(scope, verb, ctx.caller, input)
            ),
    }));
}

export function createContentActions(deps: Deps = {}): AssistantActionDef[] {
    const resources = deps.resources ?? CONTENT_RESOURCES;

    const ports = resolvePorts(deps);

    const actions: AssistantActionDef[] = [];

    for (const [kind, resource] of Object.entries(resources)) {
        if (!resource) continue;

        const scope = createScope(kind, resource);

        actions.push(...readActions(scope), ...writeActions(scope, ports));
    }

    if (!deps.resources)
        actions.push(
            ...createContentReadActions(),
            ...createContentOperationActions(deps)
        );

    return actions;
}

export const CONTENT_ACTIONS: readonly AssistantActionDef[] =
    createContentActions();
