import type { Career } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import {
    assertCampaignRefs,
    ContentError,
    defineResource,
    prisma,
    ReferenceKind,
} from '@/lib/server/systems/kit';
import { toInputJson } from '@/lib/utils/common/records/json';
import { WFRP_ERRORS } from '@/systems/wfrp/rules/public';
import type { CareerTierDef } from '@/systems/wfrpcareers/rules/types';
import { getCachedCareers } from '@/systems/wfrpcareers/server/content/cache';
import { careerNameTaken } from '@/systems/wfrpcareers/server/content/career-name';
import { toCareerData } from '@/systems/wfrpcareers/server/content/row';
import {
    createCareerSchema,
    updateCareerSchema,
} from '@/systems/wfrpcareers/server/content/schema';

const talentIds = (tiers?: CareerTierDef[]) =>
    tiers?.flatMap((t) => t.talents) ?? [];

async function assertName(campaignId: string, name: string, exceptId?: string) {
    if (await careerNameTaken(campaignId, name, exceptId))
        throw new ContentError(WFRP_ERRORS.CAREER_NAME_TAKEN, 409, undefined, {
            name,
        });
}

async function careerInUse(campaignId: string, careerId: string) {
    return (
        (await prisma.character.count({
            where: {
                campaignId,
                characteristics: {
                    path: ['career', 'careerId'],
                    equals: careerId,
                },
            },
        })) > 0
    );
}

export const careersResource = defineResource<
    Career,
    z.infer<typeof createCareerSchema>,
    z.infer<typeof updateCareerSchema>
>({
    kind: 'careers',
    idParam: 'careerId',
    label: 'Careers',
    description:
        'Careers: four tiers with characteristics, skills, talents and trappings.',
    path: '/careers',
    listFields: ['class'],
    schemas: { create: createCareerSchema, update: updateCareerSchema },
    errors: [409],
    access: { list: 'member', item: 'dm' },
    invalidates: [ReferenceKind.CAREERS],
    notFound: WFRP_ERRORS.CAREER_NOT_FOUND,
    list: async (actor) =>
        (await getCachedCareers(actor.campaignId)).map(toCareerData),
    toItem: toCareerData,
    find: (actor, id) =>
        prisma.career.findFirst({
            where: { id, campaignId: actor.campaignId },
        }),
    async create(actor, data) {
        await assertName(actor.campaignId, data.name);
        await assertCampaignRefs(actor.campaignId, {
            feat: talentIds(data.tiers),
        });

        return prisma.career.create({
            data: {
                ...data,
                campaignId: actor.campaignId,
                tiers: toInputJson(data.tiers),
            },
        });
    },
    async update(actor, existing, data) {
        if (data.name !== undefined)
            await assertName(actor.campaignId, data.name, existing.id);

        await assertCampaignRefs(actor.campaignId, {
            feat: talentIds(data.tiers),
        });

        const { tiers, ...rest } = data;

        return prisma.career.update({
            where: { id: existing.id },
            data: {
                ...rest,
                ...(tiers !== undefined && { tiers: toInputJson(tiers) }),
            },
        });
    },
    async remove(actor, existing, assertUnreferenced) {
        if (await careerInUse(actor.campaignId, existing.id))
            throw new ContentError(WFRP_ERRORS.CAREER_IN_USE, 409);

        await assertUnreferenced?.();

        await prisma.career.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
});
