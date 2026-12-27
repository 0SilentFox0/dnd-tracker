
import { assertNoLeak, findForeignContentIds } from './assert-no-leak';
import { buildIdMap, type ImportLayer, isOverrideId, loadReuseTargets, type ParsedBundle, type ReuseTarget } from './bundle-ids';
import { dropTakenSlugs } from './slug-collisions';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type CompendiumBundleDb,
    importCompendiumSection,
} from '@/lib/server/compendium-import/bundle';
import { systemTemplateHooks } from '@/lib/server/systems/registry';
import {
    type Bundle,
    BUNDLE_TABLES,
    BundleInvalidError,
    BundleSchema,
    type BundleTable,
    delegateOf,
    pick,
    type TemplateDb,
    toPrismaJson,
} from '@/lib/server/templates/bundle';
import { newContentId } from '@/lib/server/templates/ids';
import { importSpellProfiles, spellProfilesOf } from '@/lib/server/templates/spell-profiles';
import { rowHash } from '@/lib/server/templates/sync/hash';
import type { TableHashes } from '@/lib/server/templates/sync/types';
import { importUnitProfiles, profilesOf } from '@/lib/server/templates/unit-profiles';
import { CONTENT_ID_RE } from '@/lib/utils/content/content-id';
import { collectKeysAndStrings, remapIds } from '@/lib/utils/content/remap-ids';


const idCandidates = (bundle: Bundle) =>
    new Set(
        [...collectKeysAndStrings(bundle)].filter((s) => CONTENT_ID_RE.test(s))
    );

export interface ImportOptions {
    /** source id → id of an existing row in the target; mapped, not written */
    reuse?: ReadonlyMap<string, string>;
    /** copy between campaigns: no sourceId/sourceHash/slug */
    detached?: true;
}

function assertRowRefs(
    bundle: ParsedBundle,
    reuse?: ReadonlyMap<string, string>,
    reuseTargets?: ReadonlyMap<string, ReuseTarget>
) {
    const reused = [...(reuse ?? [])].map(([from, to]) => ({
        from,
        target: reuseTargets?.get(to),
    }));

    const feats = [
        ...bundle.feats,
        ...reused
            .filter((r) => r.target?.table === 'feats')
            .map((r) => ({ id: r.from, type: r.target!.type })),
    ];

    const spells = new Set([
        ...bundle.spells.map((s) => s.id),
        ...reused.filter((r) => r.target?.table === 'spells').map((r) => r.from),
    ]);

    for (const [table, rowError] of Object.entries(
        systemTemplateHooks('rowError')
    ))
        for (const row of bundle[table as BundleTable]) {
            const error = rowError(row, { feats, spells });

            if (error) throw new BundleInvalidError(error);
        }
}

function storedFor({
    t,
    rowId,
    newId,
    sourceHash,
    layer,
    detached,
}: {
    t: { columns: readonly string[] };
    rowId: string;
    newId: string;
    sourceHash: string;
    layer?: ImportLayer;
    detached?: true;
}) {
    if (detached)
        return {
            id: newId,
            sourceId: null,
            sourceHash: null,
            ...(t.columns.includes('slug') && { slug: null }),
        };

    if (!layer) return { id: newId, sourceId: rowId, sourceHash };

    if (isOverrideId(layer, rowId))
        return {
            id: newContentId(),
            sourceId: rowId,
            sourceHash: layer.overrides[rowId],
        };

    return { id: newId, sourceId: null, sourceHash: null };
}

function buildWrites({
    bundle,
    idMap,
    layer,
    options,
    targetCampaignId,
    warnings,
    hashes,
    remappedRows,
}: {
    bundle: ParsedBundle;
    idMap: Map<string, string>;
    layer?: ImportLayer;
    options?: ImportOptions;
    targetCampaignId: string;
    warnings: string[];
    hashes: TableHashes;
    remappedRows: Record<string, unknown>[];
}) {
    const idsByTable = new Map(
        BUNDLE_TABLES.map((t) => [
            t.key,
            new Set(bundle[t.key].map((r) => r.id)),
        ])
    );

    const writes = BUNDLE_TABLES.map((t) => {
        const rows = dropTakenSlugs(
            bundle[t.key].map((row) => {
                const clean = pick(row, t.columns);

                for (const [col, target] of Object.entries(t.fks)) {
                    const ref = clean[col];

                    if (
                        typeof ref === 'string' &&
                        !layer &&
                        !options?.reuse?.has(ref) &&
                        !idsByTable.get(target!)!.has(ref)
                    ) {
                        warnings.push(`${t.key} ${row.id}: ${col} → null`);
                        clean[col] = null;
                    }
                }

                const remapped = remapIds(clean, idMap);

                remappedRows.push(remapped);

                const sourceHash = rowHash(clean, t);

                (hashes[t.key] ??= {})[row.id] = sourceHash;

                const stored = storedFor({
                    t,
                    rowId: row.id,
                    newId: idMap.get(row.id)!,
                    sourceHash,
                    layer,
                    detached: options?.detached,
                });

                return {
                    ...remapped,
                    ...stored,
                    campaignId: targetCampaignId,
                } as Record<string, unknown> & {
                    id: string;
                    slug?: string | null;
                };
            }),
            new Map()
        ).map((row) => toPrismaJson(row, t));

        return { t, rows };
    });

    return writes;
}

export async function importBundle(
    tx: TemplateDb,
    raw: Bundle,
    targetCampaignId: string,
    layer?: ImportLayer,
    options?: ImportOptions
) {
    const parsed = BundleSchema.safeParse(raw);

    if (!parsed.success)
        throw new BundleInvalidError(
            API_ERRORS.IMPORT_BUNDLE_BAD_FORMAT,
            parsed.error.issues
        );

    const bundle = parsed.data;

    const reuseTargets = options?.reuse
        ? await loadReuseTargets(tx, options.reuse, targetCampaignId)
        : undefined;

    if (!layer) assertRowRefs(bundle, options?.reuse, reuseTargets);

    const warnings: string[] = [];

    const idMap = buildIdMap(tx, bundle, layer, options?.reuse);

    const foreign = layer
        ? []
        : await findForeignContentIds(
              tx,
              idCandidates(bundle),
              new Set(idMap.keys())
          );

    if (foreign.length > 0)
        throw new BundleInvalidError(
            API_ERRORS.BUNDLE_FOREIGN_CONTENT,
            undefined,
            { ids: foreign.slice(0, 5).join(', ') }
        );

    const remappedRows: Record<string, unknown>[] = [];

    const hashes: TableHashes = {};

    const writes = buildWrites({
        bundle,
        idMap,
        layer,
        options,
        targetCampaignId,
        warnings,
        hashes,
        remappedRows,
    });

    assertNoLeak(
        remappedRows,
        new Set(
            [...idMap].filter(([from, to]) => from !== to).map(([from]) => from)
        )
    );

    for (const { t, rows } of writes)
        if (rows.length > 0) await delegateOf(tx, t).createMany({ data: rows });

    await importUnitProfiles(
        tx,
        profilesOf(bundle, new Set(bundle.units.map((u) => u.id))),
        targetCampaignId,
        (id) => idMap.get(id) ?? id
    );

    await importSpellProfiles(
        tx,
        spellProfilesOf(bundle, new Set(bundle.spells.map((s) => s.id))),
        targetCampaignId,
        (id) => idMap.get(id) ?? id
    );

    if (bundle.compendium)
        await importCompendiumSection(
            tx as CompendiumBundleDb,
            bundle.compendium,
            targetCampaignId,
            idMap
        );

    return { idMap, warnings, hashes };
}
