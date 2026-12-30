import type { Feat as FeatRow } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import { getCachedFeats } from '@/lib/cache/reference-data';
import { ReferenceKind } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { createFeatSchema, updateFeatSchema } from '@/lib/schemas';
import {
    addedIds,
    assertCampaignRefs,
} from '@/lib/server/campaigns/campaign-refs';
import { assertCampaignLimits } from '@/lib/server/content/campaign-limits';
import { defineResource } from '@/lib/server/content/define-resource';
import { ContentError } from '@/lib/server/content/errors';
import { nestedLimitValues } from '@/lib/server/content/system-limits';
import {
    assertCampaignEffects,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
import { featNameTaken } from '@/lib/server/feats/feat-name';
import { featInUse } from '@/lib/server/feats/feat-usage';
import { systemContent } from '@/lib/server/systems/registry';
import { abilitiesJson } from '@/lib/utils/abilities/read';
import { toInputJson } from '@/lib/utils/common/records/json';
import { toFeatData, toFeatEditData } from '@/lib/utils/feats/row';
import { SYSTEM_CONTENT_COLUMNS as columns } from '@/lib/utils/rules/systems/content-columns';

type CreateInput = z.infer<typeof createFeatSchema>;

type UpdateInput = z.infer<typeof updateFeatSchema>;

async function assertNameFree(
    campaignId: string,
    name: string,
    exceptId?: string
) {
    if (await featNameTaken(campaignId, name, exceptId))
        throw new ContentError(API_ERRORS.FEAT_NAME_TAKEN, 409, undefined, {
            name,
        });
}

export const featsResource = defineResource<FeatRow, CreateInput, UpdateInput>({
    kind: 'feats',
    listFields: ['type', 'repeatable'],
    idParam: 'featId',
    label: 'Feats',
    description:
        '5e feats: type (origin/general/fightingStyle/epicBoon), prerequisites, repeatability, features and nested choices.',
    path: '/feats',
    schemas: { create: createFeatSchema, update: updateFeatSchema },
    errors: [409],
    access: { list: 'member', item: 'member' },
    invalidates: [ReferenceKind.FEATS],
    notFound: API_ERRORS.FEAT_NOT_FOUND,
    list: async (actor) =>
        (await getCachedFeats(actor.campaignId)).map(toFeatData),
    toItem: toFeatData,
    editView: toFeatEditData,
    find: (actor, id) =>
        prisma.feat.findFirst({ where: { id, campaignId: actor.campaignId } }),
    checkLimits: (actor, value, stored) =>
        assertCampaignLimits(
            actor,
            nestedLimitValues(value.choices),
            nestedLimitValues(stored?.choices)
        ),
    async create(actor, data) {
        await assertCampaignEffects(actor, data.abilities);
        await assertCampaignLimits(actor, nestedLimitValues(data.choices));
        await assertNameFree(actor.campaignId, data.name);
        await assertCampaignRefs(actor.campaignId, {
            spell: columns.choiceSpellIds(data.choices),
        });

        return prisma.feat.create({
            data: {
                campaignId: actor.campaignId,
                name: data.name,
                icon: data.icon ?? null,
                type: data.type,
                prerequisite: toInputJson(data.prerequisite),
                repeatable: data.repeatable,
                xpCost: data.xpCost ?? null,
                maxRank: data.maxRank ?? null,
                description: data.description ?? null,
                abilities: abilitiesJson(data.abilities),
                choices: toInputJson(data.choices),
            },
        });
    },
    async update(actor, existing, data) {
        await assertCampaignEffects(
            actor,
            data.abilities,
            storedEffectOwners(existing.abilities)
        );
        await assertCampaignLimits(
            actor,
            nestedLimitValues(data.choices),
            nestedLimitValues(existing.choices)
        );
        await assertCampaignRefs(actor.campaignId, {
            spell: addedIds(
                columns.choiceSpellIds(data.choices),
                columns.choiceSpellIds(columns.choices(existing.choices)) ?? []
            ),
        });

        if (data.name !== undefined)
            await assertNameFree(actor.campaignId, data.name, existing.id);

        const refused = await systemContent('updateErrors').feats?.(
            actor.campaignId,
            existing,
            data
        );

        if (refused) throw new ContentError(refused, 409);

        const { prerequisite, abilities, choices, ...rest } = data;

        return prisma.feat.update({
            where: { id: existing.id },
            data: {
                ...rest,
                ...(prerequisite && {
                    prerequisite: toInputJson(prerequisite),
                }),
                ...(abilities && { abilities: abilitiesJson(abilities) }),
                ...(choices && { choices: toInputJson(choices) }),
            },
        });
    },
    async remove(actor, existing, assertUnreferenced) {
        if (await featInUse(actor.campaignId, existing.id))
            throw new ContentError(API_ERRORS.FEAT_IN_USE, 409);

        await assertUnreferenced?.();

        await prisma.feat.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
});
