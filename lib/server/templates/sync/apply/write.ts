import type { Prisma } from '@prisma/client';

import { assertResultingGraph, cleanRow, deleteRemoved } from './graph';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SyncProfileScope } from '@/lib/constants/source-sync';
import { getTranslator } from '@/lib/i18n/translator';
import type { CompendiumBundleDb } from '@/lib/server/compendium-import/bundle';
import { syncCompendiumProvenance } from '@/lib/server/compendium-import/sync';
import { ContentError } from '@/lib/server/content/errors';
import { systemTemplateHooks } from '@/lib/server/systems/registry';
import {
    assertNoLeak,
    findForeignContentIds,
} from '@/lib/server/templates/assert-no-leak';
import {
    BUNDLE_TABLES,
    delegateOf,
    settingsOf,
    TemplateLeakError,
    toPrismaJson,
} from '@/lib/server/templates/bundle';
import { newContentId } from '@/lib/server/templates/ids';
import {
    collectKeysAndStrings,
    remapIds,
} from '@/lib/server/templates/remap-ids';
import { dropTakenSlugs } from '@/lib/server/templates/slug-collisions';
import { type SyncDb } from '@/lib/server/templates/sync/context';
import {
    EMPTY_PROFILE_HASH,
    profileHash,
} from '@/lib/server/templates/sync/hash';
import { indexOf } from '@/lib/server/templates/sync/index';
import {
    PROFILE_KINDS,
    profileContent,
    profileScopes,
    sourceProfile,
} from '@/lib/server/templates/sync/profiles';
import { danglingWarnings } from '@/lib/server/templates/sync/ref-checker';
import { sourceChanged } from '@/lib/server/templates/sync/selection';
import { cloneState, setEntry } from '@/lib/server/templates/sync/state';
import {
    IGNORED_DELETED,
    type SyncContext,
    type SyncItem,
} from '@/lib/server/templates/sync/types';
import { localeOrRequest } from '@/lib/utils/api/translate-error';
import { jsonContentInput } from '@/lib/utils/common/json';
import { parseRules } from '@/lib/utils/rules/schema';

export async function writeTables(
    db: SyncDb,
    ctx: SyncContext,
    selected: Map<string, SyncItem>
): Promise<{ warnings: string[]; map: Map<string, string> }> {
    const warnings: string[] = [];

    const index = indexOf(ctx);

    const map = new Map(index.sourceToLocal);

    for (const i of selected.values())
        if (i.status === 'new' || i.status === 'deletedLocally')
            map.set(i.key, newContentId());

    await assertResultingGraph(db, ctx, index, selected, map);

    const written: unknown[] = [];

    for (const t of BUNDLE_TABLES) {
        const toCreate: Record<string, unknown>[] = [];

        const taken = new Map(
            ctx.target.rows
                .filter((r) => r.table === t.key && r.row.slug)
                .map((r) => [String(r.row.slug), r.row.id])
        );

        const slugs = new Map(
            dropTakenSlugs(
                ctx.sourceBundle[t.key]
                    .filter((src) => selected.has(`${t.key}:${src.id}`))
                    .map((src) => ({
                        id:
                            selected.get(`${t.key}:${src.id}`)!.localId ??
                            map.get(src.id)!,
                        slug: src.slug as string | null | undefined,
                    })),
                taken
            ).map((r) => [r.id, r.slug ?? null])
        );

        for (const src of ctx.sourceBundle[t.key]) {
            const item = selected.get(`${t.key}:${src.id}`);

            if (!item) continue;

            const data = cleanRow(t, src, item, map, warnings);

            if ('slug' in data)
                data.slug = slugs.get(item.localId ?? map.get(src.id)!) ?? null;

            written.push(data);

            if (item.localId) {
                const { count } = await delegateOf(db, t).updateMany({
                    where: { id: item.localId, campaignId: ctx.campaignId },
                    data: toPrismaJson(
                        { ...data, sourceHash: item.sourceHash },
                        t
                    ),
                });

                if (count !== 1) throw sourceChanged();

                await systemTemplateHooks('afterSyncUpdate')[t.key]?.(db, {
                    campaignId: ctx.campaignId,
                    before: indexOf(ctx).localById.get(item.localId)?.row,
                    after: data,
                });
            } else {
                toCreate.push(
                    toPrismaJson(
                        {
                            ...data,
                            id: map.get(src.id),
                            campaignId: ctx.campaignId,
                            sourceId: src.id,
                            sourceHash: item.sourceHash,
                        },
                        t
                    )
                );
            }
        }

        if (toCreate.length > 0)
            await delegateOf(db, t).createMany({ data: toCreate });
    }

    await assertWritable(
        db,
        ctx,
        written,
        index.sourceIds,
        new Set(map.values())
    );

    const blocked = await deleteRemoved(db, ctx, selected, warnings);

    warnings.push(...(await danglingWarnings(db, ctx.campaignId)));

    if (db.compendiumEntry && db.compendiumSource) {
        await syncCompendiumProvenance(
            db as CompendiumBundleDb,
            ctx.sourceBundle.compendium,
            ctx.campaignId,
            map,
            new Set(
                [...selected.values()]
                    .filter((i) => i.status !== 'deletedInSource')
                    .map((i) => i.key)
            )
        );
        for (const item of selected.values())
            if (
                item.status === 'deletedInSource' &&
                item.localId &&
                !blocked.has(item.localId)
            )
                await db.compendiumEntry.deleteMany({
                    where: {
                        campaignId: ctx.campaignId,
                        localId: item.localId,
                    },
                });
    }

    if (ctx.sourceBundle.compendium?.pages.length)
        warnings.push(
            (await getTranslator(await localeOrRequest(), 'campaigns'))(
                'sync.compendiumNotSynced'
            )
        );

    return { warnings, map };
}

const profileDelegate = (db: SyncDb, scope: SyncProfileScope) =>
    scope === 'unitProfiles' ? db.unitProfile : db.spellProfile;

const profileFk = (scope: SyncProfileScope) =>
    scope === 'unitProfiles' ? 'unitId' : 'spellId';

export async function writeProfiles(
    db: SyncDb,
    ctx: SyncContext,
    selected: Map<string, SyncItem>,
    map: Map<string, string>
): Promise<{ skipped: Set<string>; warnings: string[] }> {
    const index = indexOf(ctx);

    const skipped = new Set<string>();

    const warnings: string[] = [];

    const writes: Array<{
        scope: SyncProfileScope;
        key: string;
        name: string;
        localId: string;
        data: Record<string, unknown>;
        seenVersion: number | null;
    }> = [];

    for (const scope of profileScopes) {
        const { table } = PROFILE_KINDS[scope];

        const sources = new Map(
            PROFILE_KINDS[scope].sourceProfiles(ctx).map((p) => [p.id, p])
        );

        for (const i of selected.values()) {
            const src = sources.get(i.key);

            if (!src) continue;

            const explicit = i.scope === scope;

            const created =
                i.scope === table &&
                (i.status === 'new' || i.status === 'deletedLocally');

            if (!explicit && !created) continue;

            if (created && profileHash(src) === EMPTY_PROFILE_HASH) continue;

            const localId = map.get(i.key)!;

            writes.push({
                scope,
                key: i.key,
                name: i.name,
                localId,
                data: remapIds(profileContent(src), map),
                seenVersion: explicit
                    ? (ctx.target.profiles[scope].get(localId)?.version ?? null)
                    : null,
            });
        }
    }

    if (writes.length === 0) return { skipped, warnings };

    const bad = await unwritableProfiles(
        db,
        ctx,
        writes,
        index.sourceIds,
        new Set(map.values())
    );

    if (bad.size > 0) {
        const t = await getTranslator(await localeOrRequest(), 'campaigns');

        for (const w of bad) {
            skipped.add(`${w.scope}:${w.key}`);
            warnings.push(t('sync.profileSkipped', { name: w.name }));
        }
    }

    for (const w of writes) {
        if (bad.has(w)) continue;

        const { scope, localId, data, seenVersion } = w;

        const delegate: ProfileDelegate | undefined = profileDelegate(db, scope);

        if (!delegate) throw new Error(`Missing ${scope} delegate`);

        const fk = { [profileFk(scope)]: localId };

        const json = {
            lore: jsonContentInput(data.lore),
            facts: jsonContentInput(data.facts),
            gallery: jsonContentInput(data.gallery),
        };

        if (seenVersion !== null) {
            const { count } = await delegate.updateMany({
                where: { campaignId: ctx.campaignId, ...fk, version: seenVersion },
                data: { ...json, version: { increment: 1 } },
            });

            if (count !== 1) throw sourceChanged();

            continue;
        }

        try {
            await delegate.create({
                data: { campaignId: ctx.campaignId, ...fk, ...json },
            });
        } catch (e) {
            if ((e as { code?: string }).code === 'P2002') throw sourceChanged();

            throw e;
        }
    }

    return { skipped, warnings };
}

interface ProfileDelegate {
    updateMany(args: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
    }): Promise<{ count: number }>;
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
}

async function assertWritable(
    db: SyncDb,
    ctx: SyncContext,
    written: unknown[],
    sourceIds: Set<string>,
    newIds: Set<string>
) {
    try {
        assertNoLeak(written, sourceIds);
    } catch (error) {
        if (error instanceof TemplateLeakError)
            throw new ContentError(API_ERRORS.SOURCE_LEAK, 422);

        throw error;
    }

    const own = new Set([...indexOf(ctx).localById.keys(), ...newIds]);

    const foreign = await findForeignContentIds(
        db,
        collectKeysAndStrings(written),
        own
    );

    if (foreign.length > 0)
        throw new ContentError(API_ERRORS.SOURCE_FOREIGN_IDS, 422);
}

// one bad profile (dangling source id or another campaign's entity) is skipped, never fails the apply
async function unwritableProfiles<W extends { data: Record<string, unknown> }>(
    db: SyncDb,
    ctx: SyncContext,
    writes: W[],
    sourceIds: Set<string>,
    newIds: Set<string>
): Promise<Set<W>> {
    const own = new Set([...indexOf(ctx).localById.keys(), ...newIds]);

    const foreign = new Set(
        await findForeignContentIds(
            db,
            collectKeysAndStrings(writes.map((w) => w.data)),
            own
        )
    );

    return new Set(
        writes.filter((w) =>
            [...collectKeysAndStrings(w.data)].some(
                (s) => sourceIds.has(s) || foreign.has(s)
            )
        )
    );
}

export async function writeCampaign(
    db: SyncDb,
    ctx: SyncContext,
    selected: SyncItem[]
) {
    const rules = selected.filter((i) => i.scope === 'rules');

    const settings = selected.some((i) => i.scope === 'settings');

    const credits = ctx.sourceBundle.credits ?? null;

    const creditsChanged = credits !== (ctx.target.credits ?? null);

    if (rules.length === 0 && !settings && !creditsChanged) return;

    const src = parseRules(ctx.sourceBundle.rules) as Record<string, unknown>;

    const next = {
        ...(parseRules(ctx.target.rules) as Record<string, unknown>),
    };

    for (const r of rules) next[r.key] = src[r.key];

    await db.campaign.update({
        where: { id: ctx.campaignId },
        data: {
            ...(rules.length > 0 && { rules: next as Prisma.InputJsonObject }),
            ...(settings && settingsOf(ctx.sourceBundle.settings)),
            ...(creditsChanged && { credits }),
        },
    });
}

export async function saveState(
    db: SyncDb,
    ctx: SyncContext,
    selected: SyncItem[],
    ignored: SyncItem[]
) {
    const baseline = cloneState(ctx.baseline);

    const ign = cloneState(ctx.ignored);

    for (const i of selected) {
        setEntry(
            baseline,
            i.scope,
            i.key,
            i.status === 'deletedInSource' ? undefined : i.sourceHash!
        );
        setEntry(ign, i.scope, i.key, undefined);
    }

    for (const i of selected)
        for (const scope of profileScopes) {
            const src =
                i.scope === PROFILE_KINDS[scope].table &&
                (i.status === 'new' || i.status === 'deletedLocally')
                    ? sourceProfile(ctx, scope, i.key)
                    : undefined;

            if (src) setEntry(baseline, scope, i.key, profileHash(src));
        }

    for (const i of ignored)
        setEntry(ign, i.scope, i.key, i.sourceHash ?? IGNORED_DELETED);

    // deleted on both sides: no S, no local row
    const { sourceIds, sourceToLocal } = indexOf(ctx);

    for (const key of [...BUNDLE_TABLES.map((t) => t.key), ...profileScopes])
        for (const k of Object.keys(baseline.tables[key] ?? {}))
            if (!sourceIds.has(k) && !sourceToLocal.has(k))
                delete baseline.tables[key]![k];

    const data = {
        sourceCampaignId: ctx.source.id,
        sourceVersion: ctx.source.contentVersion,
        baseline: baseline as Prisma.InputJsonObject,
        ignored: ign as Prisma.InputJsonObject,
        syncedAt: new Date(),
    };

    await db.campaignSourceSync.upsert({
        where: { campaignId: ctx.campaignId },
        create: { campaignId: ctx.campaignId, ...data },
        update: data,
    });
}
