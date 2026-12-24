import type { SyncProfileScope } from '@/lib/constants/source-sync';
import { getTranslator } from '@/lib/i18n/translator';
import { findForeignContentIds } from '@/lib/server/templates/assert-no-leak';
import {
    collectKeysAndStrings,
    remapIds,
} from '@/lib/server/templates/remap-ids';
import type { SyncDb } from '@/lib/server/templates/sync/context';
import {
    EMPTY_PROFILE_HASH,
    profileHash,
} from '@/lib/server/templates/sync/hash';
import { indexOf } from '@/lib/server/templates/sync/index';
import {
    PROFILE_KINDS,
    profileContent,
    profileScopes,
} from '@/lib/server/templates/sync/profiles';
import { sourceChanged } from '@/lib/server/templates/sync/selection';
import type { SyncContext, SyncItem } from '@/lib/server/templates/sync/types';
import { localeOrRequest } from '@/lib/utils/api/translate-error';
import { jsonContentInput } from '@/lib/utils/common/json';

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

        const delegate: ProfileDelegate | undefined = profileDelegate(
            db,
            scope
        );

        if (!delegate) throw new Error(`Missing ${scope} delegate`);

        const fk = { [profileFk(scope)]: localId };

        const json = {
            lore: jsonContentInput(data.lore),
            facts: jsonContentInput(data.facts),
            gallery: jsonContentInput(data.gallery),
        };

        if (seenVersion !== null) {
            const { count } = await delegate.updateMany({
                where: {
                    campaignId: ctx.campaignId,
                    ...fk,
                    version: seenVersion,
                },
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
            if ((e as { code?: string }).code === 'P2002')
                throw sourceChanged();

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
