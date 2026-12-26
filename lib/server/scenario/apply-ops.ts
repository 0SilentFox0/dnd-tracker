import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { settleContentWrite } from './action-service/write';
import {
    contentWrite,
    OWNED_WITH_CONTENT_SELECT,
    readContentStrict,
    toPage,
} from './page-store';
import { pruneVersions, snapshotIfDue } from './versions';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { SCENARIO_MAX_CONTENT_BYTES } from '@/lib/constants/campaign/scenario';
import { scenarioContentSchema } from '@/lib/schemas/campaign/scenario';
import {
    createAcquaintance,
    findAcquaintancesByNames,
} from '@/lib/server/acquaintances/service';
import { applyAiOps } from '@/lib/utils/scenario/ai/ai-ops';
import {
    acquaintanceMentionIds,
    hasRefPlaceholder,
    sectionOfMention,
    substituteRefs,
} from '@/lib/utils/scenario/ai/ai-refs';
import type { ScenarioAiOp } from '@/types/ai';
import type { ScenarioContent, ScenarioPage } from '@/types/campaign/scenario';

type Tx = Prisma.TransactionClient;

export type OpsFailure = {
    ok: false;
    status: 400 | 403 | 404 | 409 | 413;
    error: string;
    /** The same operations will never apply again: how their proposal ends. */
    closes?: 'stale' | 'rejected';
};

const refuse = (
    status: OpsFailure['status'],
    error: string,
    closes?: OpsFailure['closes']
): OpsFailure => ({ ok: false, status, error, ...(closes && { closes }) });

type Newcomer = Extract<ScenarioAiOp, { op: 'createAcquaintance' }>;

type CreatedAcquaintance = { id: string; name: string; description: string };

async function registerNewcomers(
    tx: Tx,
    campaignId: string,
    newcomers: Newcomer[]
) {
    const ids = new Map<string, string>();

    const byName =
        newcomers.length > 0
            ? await findAcquaintancesByNames(
                  tx,
                  campaignId,
                  newcomers.map((n) => n.name)
              )
            : new Map<string, string>();

    const created: CreatedAcquaintance[] = [];

    for (const n of newcomers) {
        const key = n.name.trim().toLowerCase();

        const existing = byName.get(key);

        const id = existing ?? randomUUID();

        byName.set(key, id);
        ids.set(n.ref, id);

        if (!existing)
            created.push({
                id,
                name: n.name.trim(),
                description: n.description,
            });
    }

    return { ids, created };
}

async function checkApplied(
    tx: Tx,
    campaignId: string,
    content: ScenarioContent,
    finalOps: ScenarioAiOp[],
    created: CreatedAcquaintance[]
): Promise<
    OpsFailure | { ok: true; sources: Map<string, string | undefined> }
> {
    const foreign = acquaintanceMentionIds(finalOps).filter(
        (id) => !created.some((c) => c.id === id)
    );

    if (
        foreign.length > 0 &&
        (await tx.acquaintance.count({
            where: { campaignId, id: { in: foreign } },
        })) !== foreign.length
    )
        return refuse(404, API_ERRORS.ACQUAINTANCE_NOT_FOUND);

    if (!scenarioContentSchema.safeParse(content).success)
        return refuse(400, API_ERRORS.AI_PROPOSAL_INVALID);

    if (Buffer.byteLength(JSON.stringify(content)) > SCENARIO_MAX_CONTENT_BYTES)
        return refuse(413, API_ERRORS.SCENARIO_TOO_LARGE);

    const sources = new Map(
        created.map((n) => [
            n.id,
            sectionOfMention(finalOps, n.id) ?? content.sections[0]?.id,
        ])
    );

    if ([...sources.values()].some((v) => !v))
        return refuse(400, API_ERRORS.AI_PROPOSAL_INVALID);

    return { ok: true, sources };
}

/** Writes resolved assistant operations to a page; the caller holds the campaign lock and the DM's confirmation. */
export async function applyScenarioOps(
    tx: Tx,
    {
        campaignId,
        userId,
        pageId,
        ops,
    }: {
        campaignId: string;
        userId: string;
        pageId: string;
        ops: ScenarioAiOp[];
    }
): Promise<{ ok: true; page: ScenarioPage } | OpsFailure> {
    const page = await tx.scenarioPage.findFirst({
        where: { id: pageId, campaignId },
        select: OWNED_WITH_CONTENT_SELECT,
    });

    if (!page) return refuse(404, API_ERRORS.SCENARIO_NOT_FOUND);

    const newcomers = ops.filter(
        (o): o is Newcomer => o.op === 'createAcquaintance'
    );

    if (newcomers.length > 0) {
        const campaign = await tx.campaign.findUnique({
            where: { id: campaignId },
            select: { acquaintancesEnabled: true },
        });

        if (!campaign?.acquaintancesEnabled)
            return refuse(403, API_ERRORS.ACQUAINTANCES_DISABLED);
    }

    const content = readContentStrict(page.content);

    const { ids, created } = await registerNewcomers(tx, campaignId, newcomers);

    const finalOps = newcomers.length > 0 ? substituteRefs(ops, ids) : ops;

    const applied = applyAiOps(content, finalOps);

    if (!applied.ok)
        return refuse(409, API_ERRORS.AI_PROPOSAL_STALE, 'stale');

    if (hasRefPlaceholder(finalOps))
        return refuse(400, API_ERRORS.AI_PROPOSAL_INVALID, 'rejected');

    const checked = await checkApplied(
        tx,
        campaignId,
        applied.content,
        finalOps,
        created
    );

    if (!checked.ok) return checked;

    const { sources } = checked;

    await snapshotIfDue(tx, page.id, userId, { force: true });
    await pruneVersions(tx, page.id);

    const { count } = await tx.scenarioPage.updateMany({
        where: { id: page.id, version: page.version },
        data: {
            ...contentWrite(page.title, applied.content),
            version: { increment: 1 },
        },
    });

    if (count === 0) return refuse(409, API_ERRORS.SCENARIO_CONFLICT);

    for (const n of created)
        await createAcquaintance(tx, campaignId, {
            id: n.id,
            kind: 'micro',
            name: n.name,
            description: n.description,
            sourcePageId: page.id,
            sourceSectionId: sources.get(n.id) as string,
        });

    const version = page.version + 1;

    await settleContentWrite(
        campaignId,
        { ...page, version },
        content,
        applied.content
    );

    return {
        ok: true,
        page: toPage({
            ...page,
            content: applied.content,
            version,
            updatedAt: new Date(),
        }),
    };
}
