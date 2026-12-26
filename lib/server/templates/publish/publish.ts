import type { Prisma } from '@prisma/client';

import { exportCampaign } from './export-campaign';
import {
    applySpellProfileRelease,
    planSpellProfileRelease,
} from './spell-profile-release';
import {
    applyProfileRelease,
    planProfileRelease,
} from './unit-profile-release';

import { layeredModels } from '@/lib/db/layer/config';
import { modelDelegate } from '@/lib/db/model-delegate';
import { bumpContentVersion } from '@/lib/server/campaigns/version';
import {
    BUNDLE_TABLES,
    type BundleTableDef,
    pick,
    toPrismaJson,
} from '@/lib/server/templates/bundle';
import { rowHash } from '@/lib/server/templates/sync/hash';
import { asRecord } from '@/lib/utils/common/records/json';

export interface PublishResult {
    version: number;
    added: number;
    changed: number;
    removed: number;
}

const CHUNK = 200;

const PROFILE_RELEASES = ['unitProfileRelease', 'spellProfileRelease'];

const baseDelegate = (db: object, t: BundleTableDef) =>
    modelDelegate(db, layeredModels()[t.model].base);

type BaseRow = Record<string, unknown> & { id: string; validFrom: number };

function baseRow(row: Record<string, unknown>): BaseRow {
    const { id, validFrom } = row;

    if (typeof id !== 'string' || typeof validFrom !== 'number')
        throw new Error('A base row without id or validFrom');

    return { ...row, id, validFrom };
}

const openRows = async (db: object, t: BundleTableDef, templateId: string) =>
    (
        await baseDelegate(db, t).findMany({
            where: { sourceCampaignId: templateId, validTo: null },
        })
    ).map(baseRow);

async function versionsOf(
    db: object,
    model: string,
    templateId: string
): Promise<number[]> {
    const { _max } = await modelDelegate(db, model).aggregate({
        where: { sourceCampaignId: templateId },
        _max: { validFrom: true, validTo: true },
    });

    const { validFrom, validTo } = asRecord(_max);

    return [validFrom, validTo].filter((v) => typeof v === 'number');
}

/** Newest version at which the template's base rows changed; null while it was never published. */
export async function latestPublishedVersion(
    db: object,
    templateId: string
): Promise<number | null> {
    const versions = (
        await Promise.all(
            [
                ...BUNDLE_TABLES.map((t) => layeredModels()[t.model].base),
                ...PROFILE_RELEASES.filter((model) => Reflect.get(db, model)),
            ].map((model) => versionsOf(db, model, templateId))
        )
    ).flat();

    return versions.length ? Math.max(...versions) : null;
}

/** Writes the template's current rows as the next base version; unchanged rows keep their open window. */
export async function publishTemplateVersion(
    db: Prisma.TransactionClient,
    templateId: string
): Promise<PublishResult> {
    const bundle = await exportCampaign(db, templateId);

    const plans = await Promise.all(
        BUNDLE_TABLES.map(async (t) => {
            const open = await openRows(db, t, templateId);

            const openHashes = new Map(
                open.map((row) => [row.id, rowHash(row, t)])
            );

            const rows = bundle[t.key];

            const current = new Map(rows.map((row) => [row.id, row]));

            const openSlug = new Map(
                open.map((row) => [row.id, row.slug ?? null])
            );

            const slugFixes = rows.filter(
                (row) =>
                    openHashes.get(row.id) === rowHash(row, t) &&
                    openSlug.get(row.id) !==
                        ((row.slug as string | null | undefined) ?? null)
            );

            return {
                t,
                slugFixes,
                latest: open.reduce(
                    (max, row) => Math.max(max, row.validFrom),
                    0
                ),
                inserts: rows.filter(
                    (row) => openHashes.get(row.id) !== rowHash(row, t)
                ),
                closes: [...openHashes]
                    .filter(
                        ([id, hash]) =>
                            !current.has(id) ||
                            rowHash(current.get(id)!, t) !== hash
                    )
                    .map(([id]) => id),
                added: rows.filter((row) => !openHashes.has(row.id)).length,
                removed: open.filter((row) => !current.has(row.id)).length,
            };
        })
    );

    const profilePlan = await planProfileRelease(
        db,
        templateId,
        bundle.unitProfiles ?? []
    );

    const spellProfilePlan = await planSpellProfileRelease(
        db,
        templateId,
        bundle.spellProfiles ?? []
    );

    for (const { t, slugFixes } of plans)
        for (const row of slugFixes)
            await baseDelegate(db, t).updateMany({
                where: {
                    sourceCampaignId: templateId,
                    validTo: null,
                    id: row.id,
                },
                data: { slug: (row.slug as string | null | undefined) ?? null },
            });

    const touched =
        plans.some((p) => p.inserts.length || p.closes.length) ||
        profilePlan.inserts.length > 0 ||
        profilePlan.closes.length > 0 ||
        spellProfilePlan.inserts.length > 0 ||
        spellProfilePlan.closes.length > 0;

    if (!touched) {
        const latest = Math.max(
            0,
            profilePlan.latest,
            spellProfilePlan.latest,
            ...plans.map((p) => p.latest)
        );

        return { version: latest, added: 0, changed: 0, removed: 0 };
    }

    const version = await bumpContentVersion(db, templateId);

    let added = 0,
        changed = 0,
        removed = 0;

    for (const { t, inserts, closes, added: a, removed: r } of plans) {
        const delegate = baseDelegate(db, t);

        const stamp = layeredModels()[t.model].baseFields.has('updatedAt')
            ? { updatedAt: new Date() }
            : {};

        for (let i = 0; i < closes.length; i += CHUNK)
            await delegate.updateMany({
                where: {
                    sourceCampaignId: templateId,
                    validTo: null,
                    id: { in: closes.slice(i, i + CHUNK) },
                },
                data: { validTo: version },
            });

        for (let i = 0; i < inserts.length; i += CHUNK) {
            await delegate.createMany({
                data: inserts.slice(i, i + CHUNK).map((row) =>
                    toPrismaJson(
                        {
                            ...pick(row, t.columns),
                            sourceCampaignId: templateId,
                            validFrom: version,
                            ...stamp,
                        },
                        t
                    )
                ),
            });
        }

        added += a;
        removed += r;
        changed += inserts.length - a;
    }

    await applyProfileRelease(db, templateId, profilePlan, version);
    await applySpellProfileRelease(db, templateId, spellProfilePlan, version);

    return { version, added, changed, removed };
}
