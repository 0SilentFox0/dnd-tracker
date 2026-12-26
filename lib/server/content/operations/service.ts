import { z } from 'zod';

import { abilityGet, listAbilitySources } from './ability-owners';
import {
    bodyOf,
    type CoreContentOperationId,
    kindOf,
    type OperationContext,
} from './context';
import { importOperation, importUnits } from './import-operations';
import {
    deleteSpellsByLevel,
    removeAllSpellsFromGroup,
    removeSpellFromGroup,
} from './spell-operations';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { Locale } from '@/lib/i18n/config';
import { listTracks } from '@/lib/server/audio/track-store';
import {
    readCampaignRules,
    readCustomConditionUsage,
    updateCampaignRules,
} from '@/lib/server/campaigns/rules/rules';
import { assertCan } from '@/lib/server/content/access';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { exampleCsv } from '@/lib/server/content/import/example';
import {
    DEFAULT_DEPS as EXPORT_DEFAULT_DEPS,
    exportCsv,
} from '@/lib/server/content/import/export';
import { loadNames } from '@/lib/server/content/import/names';
import { assertKindActive } from '@/lib/server/content/kind-active';
import {
    contentOperationById,
    moduleContentOperations,
} from '@/lib/server/content/operations/module-operations';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import { exportCampaign } from '@/lib/server/templates/publish/export-campaign';
import { publishTemplate } from '@/lib/server/templates/publish/service';
import {
    applySafeSource,
    applySource,
    getSourceDiff,
} from '@/lib/server/templates/sync/service';
import { OwnerKind } from '@/lib/utils/abilities/read';
import type { Actor } from '@/lib/utils/api/access/actor';
import { IMPORT_KINDS } from '@/lib/utils/content/import/kinds';

/** Core ids are typed; module ids are plain strings */
export type ContentOperationId = CoreContentOperationId | (string & {});

const id = z.string().min(1).max(200);

const paths: Partial<
    Record<CoreContentOperationId, Record<string, z.ZodType>>
> = {
    'rules.condition-usage': { slug: id },
    'spells.remove-from-group': { spellId: id },
    'spell-groups.remove-all-spells': { groupId: id },
    'abilities.get': { kind: z.enum(Object.values(OwnerKind)), ownerId: id },
    'content.import': { kind: z.enum(IMPORT_KINDS) },
    'content.export': { kind: z.enum(IMPORT_KINDS) },
    'content.import-example': { kind: z.enum(IMPORT_KINDS) },
};

const operationOf = (operationId: ContentOperationId) => {
    const operation = contentOperationById(operationId);

    if (!operation) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    return operation;
};

export function contentOperationSchema(operationId: ContentOperationId) {
    const operation = operationOf(operationId);

    return z.object({
        ...paths[operationId as CoreContentOperationId],
        ...moduleContentOperations()[operationId]?.pathParams,
        ...(operationId === 'source.diff'
            ? {
                  offset: z.number().int().min(0).default(0),
                  limit: z.number().int().min(1).max(50).default(20),
              }
            : {}),
        ...(operation.body ? { body: operation.body } : {}),
        ...(operation.query ? { query: operation.query.optional() } : {}),
    });
}
export type OperationInput = z.infer<ReturnType<typeof contentOperationSchema>>;

async function reorderTracks(ctx: OperationContext) {
    const { actor, body } = ctx;

    const { ids } = bodyOf('tracks.reorder', body);

    const known = new Set(
        (
            await prisma.campaignTrack.findMany({
                where: { campaignId: actor.campaignId },
                select: { id: true },
            })
        ).map((row) => row.id)
    );

    if (
        ids.length !== known.size ||
        new Set(ids).size !== ids.length ||
        !ids.every((trackId) => known.has(trackId))
    )
        throw new ContentError(API_ERRORS.TRACK_ORDER_MISMATCH, 400);

    await prisma.$transaction(
        ids.map((trackId, sortOrder) =>
            prisma.campaignTrack.update({
                where: { id: trackId },
                data: { sortOrder },
            })
        )
    );

    return listTracks(actor.campaignId);
}

/** Shared HTTP/action operation. It owns authorization, parsing and the write lock. */
export async function runContentOperation(
    operationId: ContentOperationId,
    actor: Actor,
    raw: unknown,
    locale?: Locale | null
): Promise<unknown> {
    const operation = operationOf(operationId);

    assertCan(actor, operation.need);

    if (
        operationId === 'abilities.get' &&
        (!raw ||
            typeof raw !== 'object' ||
            !Object.values(OwnerKind).includes(
                (raw as { kind: OwnerKind }).kind
            ))
    )
        throw new ContentError(API_ERRORS.UNKNOWN_OWNER_KIND, 400);

    // Each branch narrows against its existing operation schema below. Dynamic
    // path schemas remain explicit, never model-provided arbitrary delegates.
    const input = parseInput(
        contentOperationSchema(operationId),
        raw
    ) as Record<string, unknown>;

    const body = 'body' in input ? input.body : undefined;

    const param = (key: string) =>
        String((input as Record<string, unknown>)[key]);

    const ctx: OperationContext = { actor, input, body, locale, param };

    const work = async () => {
        switch (operationId) {
            case 'rules.get':
                return readCampaignRules(actor);
            case 'rules.update':
                return updateCampaignRules(actor, bodyOf('rules.update', body));
            case 'rules.condition-usage':
                return readCustomConditionUsage(actor, param('slug'));
            case 'campaign.export':
                return exportCampaign(prisma, actor.campaignId);
            case 'source.diff':
                return getSourceDiff(
                    actor,
                    CONTENT_OPERATIONS['source.diff'].query.parse(
                        input.query ?? {}
                    ).scope,
                    locale
                );
            case 'source.apply-safe':
                return applySafeSource(actor);
            case 'source.apply':
                return applySource(actor, bodyOf('source.apply', body));
            case 'template.publish':
                return publishTemplate(actor);
            case 'content.import':
                return importOperation(ctx);
            case 'content.import-example':
                await assertKindActive(kindOf(input.kind), actor);

                return exampleCsv(actor, kindOf(input.kind), {
                    loadNames,
                    locale: locale ?? undefined,
                });
            case 'content.export':
                await assertKindActive(kindOf(input.kind), actor);

                return exportCsv(actor, kindOf(input.kind), {
                    ...EXPORT_DEFAULT_DEPS,
                    locale: locale ?? undefined,
                });
            case 'abilities.sources':
                return listAbilitySources(ctx);
            case 'abilities.get':
                return abilityGet(ctx);
            case 'spells.remove-from-group':
                return removeSpellFromGroup(ctx);
            case 'spell-groups.remove-all-spells':
                return removeAllSpellsFromGroup(ctx);
            case 'spells.delete-by-level':
                return deleteSpellsByLevel(ctx);
            case 'units.import':
                return importUnits(ctx);
            case 'tracks.reorder':
                return reorderTracks(ctx);
        }

        const contribution = moduleContentOperations()[operationId];

        if (!contribution) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

        if (contribution.kind) await assertKindActive(contribution.kind, actor);

        return contribution.run(ctx);
    };

    // The row importer owns per-row commits for ordinary HTTP use. In the
    // assistant it reuses the enclosing transaction and savepoints.
    if (operation.method === 'GET' || operationId === 'content.import')
        return work();

    return withCampaignContentWrite(actor.campaignId, work);
}
