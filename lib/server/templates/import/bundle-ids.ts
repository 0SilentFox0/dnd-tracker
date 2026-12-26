import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    BUNDLE_TABLES,
    BundleInvalidError,
    BundleSchema,
    delegateOf,
    type TemplateDb,
} from '@/lib/server/templates/bundle';
import { newContentId } from '@/lib/server/templates/ids';

/** `overrides` (base id → sourceHash): rows that shadow a base row; any other id missing from the bundle is a base row too. */
export interface ImportLayer {
    overrides: Readonly<Record<string, string | null>>;
}

export const isOverrideId = (layer: ImportLayer | undefined, id: string) =>
    !!layer && Object.hasOwn(layer.overrides, id);

export type ParsedBundle = z.infer<typeof BundleSchema>;

export interface ReuseTarget {
    table: string;
    campaignId: unknown;
    type?: unknown;
}

export async function loadReuseTargets(
    tx: TemplateDb,
    reuse: ReadonlyMap<string, string>,
    targetCampaignId: string
) {
    const ids = [...new Set(reuse.values())];

    const found = new Map<string, ReuseTarget>();

    if (ids.length === 0) return found;

    for (const t of BUNDLE_TABLES) {
        const rows = await delegateOf(tx, t).findMany({
            where: { campaignId: targetCampaignId, id: { in: ids } },
            select: {
                id: true,
                campaignId: true,
                ...(t.key === 'feats' && { type: true }),
            },
        });

        for (const r of rows)
            found.set(r.id as string, {
                table: t.key,
                campaignId: r.campaignId,
                type: r.type,
            });
    }

    for (const id of ids)
        if (found.get(id)?.campaignId !== targetCampaignId)
            throw new BundleInvalidError(
                API_ERRORS.BUNDLE_FOREIGN_CONTENT,
                undefined,
                { ids: id }
            );

    return found;
}

export function buildIdMap(
    tx: TemplateDb,
    bundle: ParsedBundle,
    layer?: ImportLayer,
    reuse?: ReadonlyMap<string, string>
) {
    const idMap = new Map<string, string>();

    for (const t of BUNDLE_TABLES) {
        const seen = new Set<string>();

        for (const row of bundle[t.key]) {
            if (seen.has(row.id))
                throw new BundleInvalidError(
                    API_ERRORS.BUNDLE_DUPLICATE_ID,
                    undefined,
                    { key: t.key, id: row.id }
                );

            seen.add(row.id);
            idMap.set(
                row.id,
                isOverrideId(layer, row.id) ? row.id : newContentId()
            );
        }
    }

    if (bundle.compendium) {
        if (!tx.compendiumEntry || !tx.compendiumSource || !tx.scenarioPage)
            throw new BundleInvalidError(
                API_ERRORS.IMPORT_BUNDLE_NO_PROVENANCE
            );

        for (const page of bundle.compendium.pages) {
            if (idMap.has(page.id))
                throw new BundleInvalidError(
                    API_ERRORS.IMPORT_BUNDLE_DUPLICATE_PAGE_ID
                );

            idMap.set(page.id, newContentId());
        }
        for (const entry of bundle.compendium.entries) {
            const target =
                entry.kind === 'scenarioPages'
                    ? bundle.compendium.pages
                    : bundle[
                          entry.kind === 'spell-groups'
                              ? 'spellGroups'
                              : entry.kind
                      ];

            if (layer && entry.kind !== 'scenarioPages') {
                if (!idMap.has(entry.localId))
                    idMap.set(entry.localId, entry.localId);

                continue;
            }

            if (!target?.some((row) => row.id === entry.localId))
                throw new BundleInvalidError(
                    API_ERRORS.IMPORT_BUNDLE_PROVENANCE_KIND
                );
        }
    }

    for (const [from, to] of reuse ?? []) idMap.set(from, to);

    return idMap;
}
