import { assertCampaignOwner } from './owner';
import { CAMPAIGN_SETTINGS_SELECT } from './shared';
import { safeSettings } from './shared';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { BUNDLE_TABLES, delegateOf } from '@/lib/server/templates/bundle';
import {
    prepareCampaignSource,
    type PreparedCampaignSource,
} from '@/lib/server/templates/prepare-source';
import type { Actor } from '@/lib/utils/api/actor';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { asRecord } from '@/lib/utils/common/json';
import { MODULE_CONTENT_TABLES } from '@/lib/utils/rules/systems/content-tables';
import type { TemplateContentLocale } from '@/lib/utils/templates/manifest';

const DELETE_DEPENDENCIES = {
    artifacts: { select: { id: true }, orderBy: { id: 'asc' } },
    battles: { select: { id: true }, orderBy: { id: 'asc' } },
    characters: { select: { id: true }, orderBy: { id: 'asc' } },
    races: { select: { id: true }, orderBy: { id: 'asc' } },
    classes: { select: { id: true }, orderBy: { id: 'asc' } },
    feats: { select: { id: true }, orderBy: { id: 'asc' } },
    scenarioPages: { select: { id: true }, orderBy: { id: 'asc' } },
    spellGroups: { select: { id: true }, orderBy: { id: 'asc' } },
    spells: { select: { id: true }, orderBy: { id: 'asc' } },
    tracks: { select: { id: true }, orderBy: { id: 'asc' } },
    slideDecks: { select: { id: true }, orderBy: { id: 'asc' } },
    units: { select: { id: true }, orderBy: { id: 'asc' } },
    aiThreads: { select: { id: true }, orderBy: { id: 'asc' } },
    aiProposals: { select: { id: true }, orderBy: { id: 'asc' } },
    apiTokens: { select: { id: true }, orderBy: { id: 'asc' } },
    compendiumSources: { select: { id: true }, orderBy: { id: 'asc' } },
    compendiumEntries: { select: { id: true }, orderBy: { id: 'asc' } },
    compendiumRuns: { select: { id: true }, orderBy: { id: 'asc' } },
    inventoryLog: { select: { id: true }, orderBy: { id: 'asc' } },
    characterLog: { select: { id: true }, orderBy: { id: 'asc' } },
} as const;

/** Separate queries: not every module table declares a relation to Campaign. */
async function moduleDependencies(campaignId: string) {
    const rows: Record<string, unknown> = {};

    for (const { key } of MODULE_CONTENT_TABLES) {
        const table = BUNDLE_TABLES.find((t) => t.key === key);

        if (table)
            rows[key] = await delegateOf(prisma, table).findMany({
                where: { campaignId },
                select: { id: true },
                orderBy: { id: 'asc' },
            });
    }

    return rows;
}

type PreparedSource = PreparedCampaignSource;

export async function loadCampaignState(
    actor: Actor,
    operation: string,
    input: Record<string, unknown>
) {
    const row = await prisma.campaign.findUnique({
        where: { id: actor.campaignId },
        select: {
            ...CAMPAIGN_SETTINGS_SELECT,
            aiInstructions: true,
            rules: true,
            ...(operation === 'delete' && DELETE_DEPENDENCIES),
        },
    });

    if (!row) throw new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const members = await prisma.campaignMember.findMany({
        where: { campaignId: actor.campaignId },
        select: { id: true, userId: true, role: true },
        orderBy: { id: 'asc' },
    });

    let sourceHash: string | null = null;

    let source: PreparedSource | null = null;

    const sourceId =
        operation === 'create' && input.templateId
            ? String(input.templateId)
            : ['clone', 'template.save'].includes(operation)
              ? actor.campaignId
              : null;

    if (sourceId) {
        source = await prepareCampaignSource(prisma, sourceId, {
            userId: actor.userId,
            mode:
                operation === 'template.save'
                    ? 'save'
                    : operation === 'clone'
                      ? 'clone'
                      : 'create',
            contentLocale: input.contentLocale as
                | TemplateContentLocale
                | undefined,
            beforeExport: async (resolvedId) => {
                if (resolvedId === actor.campaignId) return;

                try {
                    await prisma.$queryRaw`SELECT id FROM campaigns WHERE id = ${resolvedId} FOR SHARE NOWAIT`;
                } catch {
                    throw new ContentError(
                        API_ERRORS.ASSISTANT_TEMPLATE_CHANGING,
                        409
                    );
                }
            },
        });
    }

    if (source)
        sourceHash = requestDigest({
            id: source.id,
            contentLocale: source.contentLocale,
            bundle: source.bundle,
            ...(source.layer && { layer: source.layer }),
        });

    const state = {
        settings: safeSettings(row),
        instructions: row.aiInstructions,
        rulesHash: requestDigest(row.rules ?? null),
        members,
        sourceHash,
        dependencies:
            operation === 'delete'
                ? {
                      ...Object.fromEntries(
                          Object.keys(DELETE_DEPENDENCIES).map((key) => [
                              key,
                              asRecord(row)[key] ?? [],
                          ])
                      ),
                      ...(await moduleDependencies(actor.campaignId)),
                  }
                : null,
    };

    return { state, source };
}

export async function campaignState(
    actor: Actor,
    operation: string,
    input: Record<string, unknown>
) {
    if (operation === 'delete') await assertCampaignOwner(actor);

    return (await loadCampaignState(actor, operation, input)).state;
}
