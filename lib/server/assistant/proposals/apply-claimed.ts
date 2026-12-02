import { randomUUID } from 'node:crypto';

import { settle, type Settled } from './settle';
import { applySlideOps } from './slide-ops';
import { Row } from './store';
import type { ApplyResult, Tx } from './types';

import { readProposalOps } from '@/lib/ai/proposal-ops';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { SCENARIO_MAX_CONTENT_BYTES } from '@/lib/constants/scenario';
import { type Locale } from '@/lib/i18n/config';
import { scenarioContentSchema } from '@/lib/schemas/scenario';
import {
    createAcquaintance,
    findAcquaintancesByNames,
} from '@/lib/server/acquaintances/service';
import { contentWrite } from '@/lib/server/scenario/page-store';
import {
    OWNED_WITH_CONTENT_SELECT,
    readContentStrict,
    toPage,
} from '@/lib/server/scenario/page-store';
import { pruneVersions, snapshotIfDue } from '@/lib/server/scenario/versions';
import { applyAiOps } from '@/lib/utils/scenario/ai-ops';
import {
    acquaintanceMentionIds,
    hasRefPlaceholder,
    sectionOfMention,
    substituteRefs,
} from '@/lib/utils/scenario/ai-refs';
import type { AddSlideAiOp, ScenarioAiOp } from '@/types/ai';
import type { ScenarioContent } from '@/types/scenario';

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
    | { ok: false; failure: Extract<ApplyResult, { ok: false }> }
    | { ok: true; sources: Map<string, string | undefined> }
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
        return {
            ok: false as const,
            failure: {
                ok: false as const,
                status: 404,
                error: API_ERRORS.ACQUAINTANCE_NOT_FOUND,
            },
        };

    if (!scenarioContentSchema.safeParse(content).success)
        return {
            ok: false as const,
            failure: {
                ok: false as const,
                status: 400,
                error: API_ERRORS.AI_PROPOSAL_INVALID,
            },
        };

    if (Buffer.byteLength(JSON.stringify(content)) > SCENARIO_MAX_CONTENT_BYTES)
        return {
            ok: false as const,
            failure: {
                ok: false as const,
                status: 413,
                error: API_ERRORS.SCENARIO_TOO_LARGE,
            },
        };

    const sources = new Map(
        created.map((n) => [
            n.id,
            sectionOfMention(finalOps, n.id) ?? content.sections[0]?.id,
        ])
    );

    if ([...sources.values()].some((v) => !v))
        return {
            ok: false as const,
            failure: {
                ok: false as const,
                status: 400,
                error: API_ERRORS.AI_PROPOSAL_INVALID,
            },
        };

    return { ok: true as const, sources };
}

export async function applyClaimed(
    tx: Tx,
    campaignId: string,
    userId: string,
    proposal: Row,
    locale: Locale
): Promise<ApplyResult | Settled> {
    const ops = readProposalOps(proposal.ops);

    if (
        ops.length === 0 &&
        Array.isArray(proposal.ops) &&
        proposal.ops.length > 0
    )
        throw new Error('ai proposal ops are unreadable');

    const slideOps = ops.filter((o): o is AddSlideAiOp => o.op === 'addSlide');

    if (slideOps.length > 0)
        return slideOps.length === ops.length
            ? applySlideOps(tx, campaignId, proposal, slideOps, locale)
            : { ok: false, status: 400, error: API_ERRORS.AI_PROPOSAL_INVALID };

    return applyScenarioOps(
        tx,
        campaignId,
        userId,
        proposal,
        ops as ScenarioAiOp[]
    );
}

async function applyScenarioOps(
    tx: Tx,
    campaignId: string,
    userId: string,
    proposal: Row,
    scenarioOps: ScenarioAiOp[]
): Promise<ApplyResult | Settled> {
    const proposalId = proposal.id;

    const page = await tx.scenarioPage.findFirst({
        where: { id: proposal.pageId, campaignId },
        select: OWNED_WITH_CONTENT_SELECT,
    });

    if (!page)
        return { ok: false, status: 404, error: API_ERRORS.SCENARIO_NOT_FOUND };

    const newcomers = scenarioOps.filter(
        (o): o is Extract<ScenarioAiOp, { op: 'createAcquaintance' }> =>
            o.op === 'createAcquaintance'
    );

    if (newcomers.length > 0) {
        const campaign = await tx.campaign.findUnique({
            where: { id: campaignId },
            select: { acquaintancesEnabled: true },
        });

        if (!campaign?.acquaintancesEnabled)
            return {
                ok: false,
                status: 403,
                error: API_ERRORS.ACQUAINTANCES_DISABLED,
            };
    }

    const content = readContentStrict(page.content);

    const { ids, created } = await registerNewcomers(tx, campaignId, newcomers);

    const finalOps =
        newcomers.length > 0 ? substituteRefs(scenarioOps, ids) : scenarioOps;

    const applied = applyAiOps(content, finalOps);

    if (!applied.ok)
        return settle(
            tx,
            proposalId,
            'stale',
            409,
            API_ERRORS.AI_PROPOSAL_STALE
        );

    if (hasRefPlaceholder(finalOps))
        return settle(
            tx,
            proposalId,
            'rejected',
            400,
            API_ERRORS.AI_PROPOSAL_INVALID
        );

    const checked = await checkApplied(
        tx,
        campaignId,
        applied.content,
        finalOps,
        created
    );

    if (!checked.ok) return checked.failure;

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

    if (count === 0)
        return { ok: false, status: 409, error: API_ERRORS.SCENARIO_CONFLICT };

    for (const n of created)
        await createAcquaintance(tx, campaignId, {
            id: n.id,
            kind: 'micro',
            name: n.name,
            description: n.description,
            sourcePageId: page.id,
            sourceSectionId: sources.get(n.id) as string,
        });

    await tx.aiProposal.update({
        where: { id: proposalId },
        data: { status: 'applied', appliedVersion: page.version + 1 },
    });

    return {
        ok: true,
        page: toPage({
            ...page,
            content: applied.content,
            version: page.version + 1,
            updatedAt: new Date(),
        }),
    };
}
