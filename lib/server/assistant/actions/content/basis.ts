import {
    contentOperationState,
    contentPreviewState,
    loadNamedRows,
    rowsMentioning,
} from './preview';
import { contentSnapshot, lockHeroRows } from './snapshot';

import 'server-only';
import { prisma } from '@/lib/db';
import type { ContentImportInput } from '@/lib/schemas/content/import';
import { stampDigest } from '@/lib/server/assistant/digest';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { planImport } from '@/lib/server/content/import/import-content';
import { loadKeys } from '@/lib/server/content/import/slug';
import { moduleContentOperations } from '@/lib/server/content/operations/module-operations';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import type { Actor } from '@/lib/utils/api/access/actor';
import { asRecord } from '@/lib/utils/common/records/json';
import { nameKey } from '@/lib/utils/content/import/mapping';
import type { ImportKind } from '@/types/content/import';

type Row = Record<string, unknown>;

type OperationState = Awaited<ReturnType<typeof contentOperationState>>;

/** Rows a record write shows and stands on. A deletion holds the hero rows until it ends: their writers do not take the content lock. */
export async function recordState(
    actor: Actor,
    kind: string,
    id: string | undefined,
    body: unknown
) {
    if (!body) await lockHeroRows(actor.campaignId);

    const rows = await contentPreviewState(actor, kind, id, body);

    return { ...rows, system: (await loadRules(actor.campaignId)).system };
}

/** What makes a proposed record write stale besides its own row: for a deletion every row that mentions what goes away, for any other write the rows its body names. */
export function recordBasis(state: unknown, body: unknown): unknown {
    if (!body) return state;

    const root = asRecord(state);

    const named = collectKeysAndStrings(body);

    return {
        system: root.system,
        named: Object.entries(asRecord(root.tables)).flatMap(([table, rows]) =>
            (Array.isArray(rows) ? (rows as Row[]) : [])
                .filter((row) => named.has(String(row.id)))
                .map((row) => [table, row])
        ),
    };
}

async function importBasis(actor: Actor, operation: string, input: Row) {
    const { campaignId } = actor;

    if (operation === 'units.import') {
        const names = new Set(
            [...collectKeysAndStrings(input.body)].map(nameKey)
        );

        const [units, races] = await Promise.all([
            loadKeys(campaignId, 'units'),
            loadKeys(campaignId, 'races'),
        ]);

        return [units, races].map((rows) =>
            rows.filter(({ name }) => names.has(nameKey(name)))
        );
    }

    const { plans } = await planImport(
        actor,
        input.kind as ImportKind,
        input.body as ContentImportInput
    );

    return loadNamedRows(
        campaignId,
        plans.map(({ existingId, body }) => [existingId, body])
    );
}

const isImport = (operation: string) =>
    operation === 'content.import' || operation === 'units.import';

/** Another rule system or fewer conditions reach every record; an operation with no projection may read any of them. */
const needsWholeContent = (
    operation: string,
    input: Row,
    projected: OperationState
) => {
    const body = asRecord(input.body);

    return operation === 'rules.update'
        ? !!body.system || !!body.removeCustomConditions
        : !projected && !isImport(operation);
};

/** What makes a proposed content operation stale. */
export async function operationBasis(
    actor: Actor,
    operation: string,
    input: Row,
    projected: OperationState
): Promise<unknown> {
    if (needsWholeContent(operation, input, projected))
        return contentSnapshot(actor);

    const { campaignId } = actor;

    if (isImport(operation))
        return {
            system: (await loadRules(campaignId)).system,
            named: await loadNamedRows(campaignId, input),
            matched: await importBasis(actor, operation, input),
        };

    if (operation === 'spells.delete-by-level') {
        await lockHeroRows(campaignId);

        return rowsMentioning(
            campaignId,
            (projected?.tables?.spells ?? []).map((row) => String(row.id))
        );
    }

    const erases =
        moduleContentOperations()[operation]?.assistant?.erasesProgress;

    return {
        projected,
        named: await loadNamedRows(campaignId, input),
        ...(erases && {
            heroes: await stampDigest(prisma, 'CharacterSkills', {
                character: { campaignId },
            }),
        }),
    };
}
