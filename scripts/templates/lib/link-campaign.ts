import type { Prisma, PrismaClient } from '@prisma/client';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import {
    type KindMatch,
    LINK_METHODS,
    linkBaseline,
    matchKind,
    type Pair,
    requiresUnlinked,
    type SourceRef,
} from './link-match';

import {
    BUNDLE_TABLES,
    type BundleTable,
    delegateOf,
    type TemplateDb,
} from '@/lib/server/templates/bundle';
import { cachedExport } from '@/lib/server/templates/bundle-cache';
import { templateTranslationsFor } from '@/lib/server/templates/dictionaries';
import { localizedExport } from '@/lib/server/templates/localized-export';
import { rowName } from '@/lib/server/templates/sync/classify';
import { mechanicKeysOf, settingsHash } from '@/lib/server/templates/sync/hash';
import type { SyncState } from '@/lib/server/templates/sync/types';
import type { TemplateContentLocale } from '@/lib/utils/templates/manifest';
import {
    isCanonicalTemplate,
    localizationOf,
} from '@/lib/utils/templates/registry';

type Db = TemplateDb & Pick<Prisma.TransactionClient, 'campaignSourceSync'>;

export type LinkOptions = {
    campaignId: string;
    template: string;
    locale?: string;
    manual?: Record<string, string>;
    offerNew?: boolean;
    kinds?: string[];
    noLineage?: boolean;
};

export type LinkPlan = {
    campaignId: string;
    templateId: string;
    templateVersion: number;
    locale: string;
    setLocale: boolean;
    kinds: Array<{ table: BundleTable; match: KindMatch }>;
    requiresUnlinked: Array<{ from: string; table: string; key: string }>;
    errors: string[];
    existingState: SyncState | null;
    linked: Set<string>;
    sourceRows: (
        table: string
    ) => Array<Record<string, unknown> & { id: string }>;
    ruleKeys: string[];
    settingsHash: string;
    breakCycle: boolean;
    newPairs: Array<{ table: BundleTable } & Pair>;
};

const NAME_COLUMNS = ['name', 'title', 'race'];

export async function planLink(db: Db, opts: LinkOptions): Promise<LinkPlan> {
    const errors: string[] = [];

    const campaign = await db.campaign.findUnique({
        where: { id: opts.campaignId },
    });

    if (!campaign) throw new Error(`campaign ${opts.campaignId} not found`);

    const tpl = await db.campaign.findFirst({
        where: {
            OR: [
                { id: opts.template },
                { kind: 'template', templateKey: opts.template },
            ],
        },
    });

    if (!tpl) throw new Error(`template ${opts.template} not found`);

    if (tpl.kind !== 'template') errors.push('source is not a template');

    if (campaign.kind === 'template') errors.push('target is a template');

    if (campaign.baseSourceId || tpl.baseSourceId)
        errors.push('layered campaigns are not supported (baseSourceId set)');

    if (campaign.createdFromId && campaign.createdFromId !== tpl.id)
        errors.push(
            `campaign already has createdFromId ${campaign.createdFromId}`
        );

    if (tpl.createdFromId && tpl.createdFromId !== campaign.id)
        errors.push(`template createdFromId points to ${tpl.createdFromId}`);

    const locale = campaign.locale ?? opts.locale ?? 'uk';

    if (campaign.locale && opts.locale && campaign.locale !== opts.locale)
        errors.push(
            `campaign locale is ${campaign.locale}, not ${opts.locale}`
        );

    const localization = isCanonicalTemplate(tpl) ? localizationOf(tpl) : null;

    if (
        localization &&
        !localization.locales.includes(locale as TemplateContentLocale)
    )
        errors.push(`template has no ${locale} content`);

    const translations = localization
        ? await templateTranslationsFor(
              localization.templateKey,
              locale as TemplateContentLocale
          )
        : null;

    const raw = await cachedExport(db, tpl.id, tpl.contentVersion);

    const localized = translations
        ? await localizedExport(db, tpl.id, tpl.contentVersion, {
              translations,
              locale: locale as TemplateContentLocale,
          })
        : raw;

    const wanted = new Set(
        opts.kinds ??
            BUNDLE_TABLES.map((t) => t.key).filter((k) => k !== 'tracks')
    );

    const known = new Set<string>(BUNDLE_TABLES.map((t) => t.key));

    for (const k of wanted) if (!known.has(k)) errors.push(`unknown kind ${k}`);

    const sourceIndex = new Map<string, SourceRef>();

    for (const t of BUNDLE_TABLES)
        for (const row of localized[t.key])
            sourceIndex.set(row.id, { table: t.key, row });

    const kinds: LinkPlan['kinds'] = [];

    const linked = new Set<string>();

    const newPairs: LinkPlan['newPairs'] = [];

    for (const t of BUNDLE_TABLES) {
        const srcRows = localized[t.key];

        if (!srcRows.length) continue;

        const nameCols = NAME_COLUMNS.filter((c) => t.columns.includes(c));

        const localRows = await delegateOf(db, t).findMany({
            where: { campaignId: campaign.id },
            select: Object.fromEntries(
                ['id', 'sourceId', ...nameCols].map((c) => [c, true])
            ),
        });

        const rawById = new Map(raw[t.key].map((r) => [r.id, r]));

        const lineage = new Map(
            (
                await delegateOf(db, t).findMany({
                    where: { campaignId: tpl.id },
                    select: { id: true, sourceId: true },
                })
            ).map((r) => [r.id as string, r.sourceId as string | null])
        );

        const local = localRows.map((r) => ({
            id: r.id as string,
            sourceId: (r.sourceId as string | null) ?? null,
            name: rowName(r),
        }));

        const source = srcRows.map((r) => ({
            id: r.id,
            name: rowName(rawById.get(r.id) ?? r),
            localizedName: rowName(r),
            lineageId: opts.noLineage ? null : (lineage.get(r.id) ?? null),
        }));

        const manualHere = Object.fromEntries(
            Object.entries(opts.manual ?? {}).filter(([s]) =>
                source.some((x) => x.id === s)
            )
        );

        const match = matchKind(
            wanted.has(t.key) ? local : [],
            source,
            wanted.has(t.key) ? manualHere : {}
        );

        for (const l of local)
            if (l.sourceId && source.some((s) => s.id === l.sourceId))
                linked.add(l.sourceId);

        for (const p of match.pairs) {
            linked.add(p.sourceId);
            newPairs.push({ table: t.key, ...p });
        }

        if (match.manualRejected.length)
            errors.push(
                `${t.key}: manual pairs rejected: ${match.manualRejected.join(', ')}`
            );

        kinds.push({ table: t.key, match });
    }

    const state = await db.campaignSourceSync.findUnique({
        where: { campaignId: campaign.id },
    });

    const existingState =
        state?.sourceCampaignId === tpl.id
            ? (state.baseline as unknown as SyncState)
            : null;

    return {
        campaignId: campaign.id,
        templateId: tpl.id,
        templateVersion: tpl.contentVersion,
        locale,
        setLocale: !campaign.locale,
        kinds,
        requiresUnlinked: requiresUnlinked(sourceIndex, linked),
        errors,
        existingState,
        linked,
        sourceRows: (table) =>
            (
                localized as unknown as Record<
                    string,
                    Array<Record<string, unknown> & { id: string }>
                >
            )[table] ?? [],
        ruleKeys: mechanicKeysOf(localized.rules),
        settingsHash: settingsHash(localized.settings),
        breakCycle: tpl.createdFromId === campaign.id,
        newPairs,
    };
}

export function formatPlan(plan: LinkPlan): string {
    const lines = [
        `campaign ${plan.campaignId} -> template ${plan.templateId} (v${plan.templateVersion}, locale ${plan.locale}${plan.setLocale ? ', will be set' : ''})`,
    ];

    for (const { table, match } of plan.kinds) {
        const by = Object.fromEntries(LINK_METHODS.map((m) => [m, 0]));

        for (const p of match.pairs) by[p.method] += 1;

        lines.push(
            `${table}: new ${match.pairs.length} (${LINK_METHODS.map((m) => `${m} ${by[m]}`).join(', ')}), already ${match.already}, ambiguous ${match.ambiguous.length}, unmatched local ${match.unmatchedLocal.length}, unmatched source ${match.unmatchedSource.length}`
        );

        for (const a of match.ambiguous.slice(0, 10))
            lines.push(
                `  ambiguous "${a.name}": local ${a.localIds.length}, source ${a.sourceIds.length}`
            );
    }

    lines.push(`requiresUnlinked: ${plan.requiresUnlinked.length}`);

    for (const r of plan.requiresUnlinked.slice(0, 20))
        lines.push(`  ${r.from} needs ${r.table}/${r.key}`);

    for (const e of plan.errors) lines.push(`ERROR: ${e}`);

    lines.push(`cycle break: ${plan.breakCycle ? 'yes' : 'no'}`);

    return lines.join('\n');
}

export function blockers(plan: LinkPlan, acceptRequires = false): string[] {
    return [
        ...plan.errors,
        ...(plan.requiresUnlinked.length && !acceptRequires
            ? [
                  `requiresUnlinked is not empty (${plan.requiresUnlinked.length})`,
              ]
            : []),
    ];
}

type Backup = {
    rows: Array<{
        table: BundleTable;
        id: string;
        sourceId: string | null;
        sourceHash: string | null;
        campaignId: string;
    }>;
    campaigns: Array<{
        id: string;
        createdFromId: string | null;
        locale: string | null;
    }>;
    syncs: Array<Record<string, unknown>>;
    absentSyncs: string[];
};

const tableDef = (key: string) => BUNDLE_TABLES.find((t) => t.key === key)!;

export const defaultBackupPath = (campaignId: string) =>
    join(homedir(), 'backups', `link-${campaignId}-${Date.now()}.json`);

async function takeBackup(db: Db, plan: LinkPlan): Promise<Backup> {
    const rows: Backup['rows'] = [];

    for (const [table, ids] of Object.entries(
        Object.groupBy(plan.newPairs, (p) => p.table)
    )) {
        const found = await delegateOf(db, tableDef(table)).findMany({
            where: { id: { in: ids!.map((p) => p.localId) } },
            select: {
                id: true,
                sourceId: true,
                sourceHash: true,
                campaignId: true,
            },
        });

        for (const r of found)
            rows.push({
                table: table as BundleTable,
                id: r.id as string,
                sourceId: (r.sourceId as string | null) ?? null,
                sourceHash: (r.sourceHash as string | null) ?? null,
                campaignId: r.campaignId as string,
            });
    }

    const campaigns = await db.campaign.findMany({
        where: { id: { in: [plan.campaignId, plan.templateId] } },
        select: { id: true, createdFromId: true, locale: true },
    });

    const syncs = await db.campaignSourceSync.findMany({
        where: { campaignId: { in: [plan.campaignId, plan.templateId] } },
    });

    const have = new Set(syncs.map((s) => s.campaignId));

    return {
        rows,
        campaigns,
        syncs: syncs as unknown as Array<Record<string, unknown>>,
        absentSyncs: [plan.campaignId, plan.templateId].filter(
            (id) => !have.has(id)
        ),
    };
}

export async function applyLink(
    prisma: PrismaClient,
    plan: LinkPlan,
    opts: { offerNew: boolean; backupPath: string }
): Promise<{ backupPath: string; rows: number }> {
    const backup = await takeBackup(prisma, plan);

    mkdirSync(dirname(opts.backupPath), { recursive: true });
    writeFileSync(opts.backupPath, JSON.stringify(backup, null, 2));

    await prisma.$transaction(
        async (tx) => {
            for (const p of plan.newPairs) {
                const { count } = await delegateOf(
                    tx,
                    tableDef(p.table)
                ).updateMany({
                    where: {
                        id: p.localId,
                        campaignId: plan.campaignId,
                        sourceId: null,
                    },
                    data: { sourceId: p.sourceId, sourceHash: null },
                });

                if (count !== 1)
                    throw new Error(
                        `${p.table} ${p.localId} changed since the plan (count ${count}); aborted`
                    );
            }

            await tx.campaign.update({
                where: { id: plan.campaignId },
                data: {
                    createdFromId: plan.templateId,
                    ...(plan.setLocale && { locale: plan.locale }),
                },
            });

            const baseline = linkBaseline({
                tables: BUNDLE_TABLES,
                sourceRows: plan.sourceRows,
                linked: plan.linked,
                newlyLinked: new Set(plan.newPairs.map((p) => p.sourceId)),
                offerNew: opts.offerNew,
                ruleKeys: plan.ruleKeys,
                settingsHash: plan.settingsHash,
                existing: plan.existingState ?? undefined,
            }) as unknown as Prisma.InputJsonObject;

            await tx.campaignSourceSync.upsert({
                where: { campaignId: plan.campaignId },
                create: {
                    campaignId: plan.campaignId,
                    sourceCampaignId: plan.templateId,
                    sourceVersion: plan.templateVersion,
                    baseline,
                },
                update: plan.existingState
                    ? { baseline }
                    : {
                          sourceCampaignId: plan.templateId,
                          sourceVersion: plan.templateVersion,
                          baseline,
                          ignored: {},
                      },
            });

            if (plan.breakCycle) {
                await tx.campaign.update({
                    where: { id: plan.templateId },
                    data: { createdFromId: null },
                });
                await tx.campaignSourceSync.deleteMany({
                    where: {
                        campaignId: plan.templateId,
                        sourceCampaignId: plan.campaignId,
                    },
                });
            }
        },
        { timeout: 60_000, maxWait: 10_000 }
    );

    return { backupPath: opts.backupPath, rows: plan.newPairs.length };
}

/** Only safe before any sync ran after linking: it restores sourceId/sourceHash and the sync state from the backup, discarding later baselines. */
export async function rollbackLink(prisma: PrismaClient, file: string) {
    const backup = JSON.parse(readFileSync(file, 'utf8')) as Backup;

    await prisma.$transaction(
        async (tx) => {
            const own = new Set(backup.campaigns.map((c) => c.id));

            for (const r of backup.rows) {
                if (!own.has(r.campaignId))
                    throw new Error(
                        `backup row ${r.id} has a foreign campaign`
                    );

                await delegateOf(tx, tableDef(r.table)).updateMany({
                    where: { id: r.id, campaignId: r.campaignId },
                    data: { sourceId: r.sourceId, sourceHash: r.sourceHash },
                });
            }

            for (const c of backup.campaigns)
                await tx.campaign.update({
                    where: { id: c.id },
                    data: { createdFromId: c.createdFromId, locale: c.locale },
                });

            await tx.campaignSourceSync.deleteMany({
                where: { campaignId: { in: backup.absentSyncs } },
            });

            for (const s of backup.syncs) {
                const data = {
                    ...s,
                    syncedAt: new Date(s.syncedAt as string),
                } as unknown as Prisma.CampaignSourceSyncUncheckedCreateInput;

                await tx.campaignSourceSync.upsert({
                    where: { campaignId: data.campaignId },
                    create: data,
                    update: data,
                });
            }
        },
        { timeout: 60_000, maxWait: 10_000 }
    );

    return {
        rows: backup.rows.length,
        campaigns: backup.campaigns.length,
        syncs: backup.syncs.length,
        deletedSyncs: backup.absentSyncs.length,
    };
}
