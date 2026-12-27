import { needsBlockedDependency } from './apply/graph';
import {
    saveState,
    writeCampaign,
    writeTables,
} from './apply/write';
import { writeProfiles } from './apply/write-profiles';

import { SYNC_DEFAULT_ON } from '@/lib/constants/content/source-sync';
import { getTranslator } from '@/lib/i18n/translate/translator';
import type { SourceSyncApplyInput } from '@/lib/schemas/content/source-sync';
import { isPaymentLocked } from '@/lib/server/campaigns/rules-history/payment-lock';
import { classify } from '@/lib/server/templates/sync/classify';
import {
    loadSyncContext,
    type SyncDb,
} from '@/lib/server/templates/sync/context';
import { indexOf } from '@/lib/server/templates/sync/index';
import { type LayeredDb, layerOf } from '@/lib/server/templates/sync/layered';
import {
    applyLayered,
    previewLayeredSelection,
} from '@/lib/server/templates/sync/layered-apply';
import { isProfileScope, profileSides } from '@/lib/server/templates/sync/profiles';
import {
    applyAll,
    keyOf,
    sourceSelection,
} from '@/lib/server/templates/sync/selection';
import {
    type SyncContext,
    type SyncItem,
} from '@/lib/server/templates/sync/types';
import { localeOrRequest } from '@/lib/utils/api/response/translate-error';
import { parseRules } from '@/lib/utils/rules/schema';
import type { SourceApplyResult } from '@/types/campaign/campaigns';

async function loadClassified(
    db: SyncDb,
    campaignId: string,
    access?: { userId: string }
) {
    const ctx = await loadSyncContext(db, campaignId, access);

    return { ctx, all: new Map(classify(ctx).map((i) => [keyOf(i), i])) };
}

function previewSides(
    ctx: SyncContext,
    index: ReturnType<typeof indexOf>,
    item: SyncItem
) {
    if (isProfileScope(item.scope))
        return profileSides(ctx, item.scope, item.key);

    const before = item.localId
        ? (index.localById.get(item.localId)?.row ?? null)
        : item.scope === 'rules'
          ? parseRules(ctx.target.rules)[
                item.key as keyof ReturnType<typeof parseRules>
            ]
          : item.scope === 'settings'
            ? ctx.target.settings
            : null;

    const after =
        item.status === 'deletedInSource'
            ? null
            : (index.sourceIndex.get(item.key)?.row ??
              (item.scope === 'rules'
                  ? parseRules(ctx.sourceBundle.rules)[
                        item.key as keyof ReturnType<typeof parseRules>
                    ]
                  : item.scope === 'settings'
                    ? ctx.sourceBundle.settings
                    : null));

    return { before, after };
}

const safeSelection = (all: Map<string, SyncItem>): SourceSyncApplyInput =>
    applyAll(
        [...all.values()].filter(
            (i) =>
                i.visible &&
                !i.ignored &&
                SYNC_DEFAULT_ON.has(i.status) &&
                !needsBlockedDependency(i, all)
        )
    );

export async function previewSourceSelection(
    db: SyncDb,
    campaignId: string,
    body: SourceSyncApplyInput | 'safe',
    access?: { userId: string }
) {
    const layer = await layerOf(db, campaignId);

    if (layer)
        return previewLayeredSelection(
            db as LayeredDb,
            campaignId,
            layer,
            body,
            access
        );

    const { ctx, all } = await loadClassified(db, campaignId, access);

    const { items, ignored, autoAdded } = sourceSelection(
        all,
        body === 'safe' ? safeSelection(all) : body
    );

    const index = indexOf(ctx);

    return {
        sourceId: ctx.source.id,
        items: items.map((item) => ({
            ...item,
            ...previewSides(ctx, index, item),
        })),
        ignored,
        autoAdded,
        credits: {
            before: ctx.target.credits ?? null,
            after: ctx.sourceBundle.credits ?? null,
        },
    };
}

async function applySelection(
    db: SyncDb,
    ctx: SyncContext,
    all: Map<string, SyncItem>,
    body: SourceSyncApplyInput,
    authorId: string | null
): Promise<SourceApplyResult> {
    const { selected, autoAdded, items, ignored } = sourceSelection(all, body);

    const tableItems = new Map(
        [...selected].filter(([, i]) => !isProfileScope(i.scope))
    );

    const { warnings, map } = await writeTables(db, ctx, tableItems);

    const profiles = await writeProfiles(db, ctx, selected, map);

    warnings.push(...profiles.warnings);

    const skipped = new Set(profiles.skipped);

    const payment = items.find(
        (i) => i.scope === 'rules' && i.key === 'magicLayers'
    );

    if (
        payment &&
        (await isPaymentLocked(
            db,
            ctx.campaignId,
            ctx.target.rules,
            ctx.sourceBundle.rules
        ))
    ) {
        skipped.add(keyOf(payment));

        warnings.push(
            (await getTranslator(await localeOrRequest(), 'campaigns'))(
                'sync.paymentSkipped'
            )
        );
    }

    const written = items.filter((i) => !skipped.has(keyOf(i)));

    await writeCampaign(db, ctx, written, authorId);

    await saveState(db, ctx, written, ignored);

    return {
        applied: written.length,
        ignored: ignored.length,
        autoAdded: autoAdded.map(({ scope, key, name }) => ({
            scope,
            key,
            name,
        })),
        warnings,
    };
}

export async function applySourceChanges(
    db: SyncDb,
    campaignId: string,
    body: SourceSyncApplyInput,
    access?: { userId: string }
): Promise<SourceApplyResult> {
    const layer = await layerOf(db, campaignId);

    if (layer)
        return applyLayered(db as LayeredDb, campaignId, layer, body, access);

    const { ctx, all } = await loadClassified(db, campaignId, access);

    return applySelection(db, ctx, all, body, access?.userId ?? null);
}

export async function applySafeSourceChanges(
    db: SyncDb,
    campaignId: string,
    access?: { userId: string }
): Promise<SourceApplyResult> {
    const layer = await layerOf(db, campaignId);

    if (layer)
        return applyLayered(db as LayeredDb, campaignId, layer, 'safe', access);

    const { ctx, all } = await loadClassified(db, campaignId, access);

    return applySelection(
        db,
        ctx,
        all,
        safeSelection(all),
        access?.userId ?? null
    );
}
