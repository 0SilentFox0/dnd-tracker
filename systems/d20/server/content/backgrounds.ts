import type { Background } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type Actor,
    assertCampaignLimits,
    ContentError,
    defineResource,
    getCachedBackgrounds,
    nameTaken,
    nestedLimitValues,
    prisma,
    ReferenceKind,
} from '@/lib/server/systems/kit';
import { toInputJson } from '@/lib/utils/common/records/json';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { backgroundAsiRules } from '@/systems/d20/rules/backgrounds/asi';
import { backgroundSpellIds } from '@/systems/d20/rules/backgrounds/references';
import { toBackgroundData } from '@/systems/d20/rules/backgrounds/row';
import {
    createBackgroundSchema,
    updateBackgroundSchema,
} from '@/systems/d20/rules/backgrounds/schema';
import { backgroundInUse } from '@/systems/d20/server/content/background-usage';

async function validateRefs(
    campaignId: string,
    originFeatId: string | null | undefined,
    choices?: unknown
) {
    const ids = backgroundSpellIds(choices);

    if (
        ids.length &&
        (await prisma.spell.count({
            where: { campaignId, id: { in: ids } },
        })) !== ids.length
    )
        throw new ContentError(API_ERRORS.FOREIGN_SPELL, 422);

    if (!originFeatId) return;

    const feat = await prisma.feat.findFirst({
        where: { id: originFeatId, campaignId },
        select: { id: true, type: true },
    });

    if (!feat || feat.type !== 'origin')
        throw new ContentError(API_ERRORS.BACKGROUND_FEAT_INVALID, 422);
}

async function assertName(campaignId: string, name: string, exceptId?: string) {
    if (
        await nameTaken(
            (where) =>
                prisma.background.findFirst({ where, select: { id: true } }),
            campaignId,
            name,
            exceptId
        )
    )
        throw new ContentError(
            API_ERRORS.BACKGROUND_NAME_TAKEN,
            409,
            undefined,
            { name }
        );
}

const checkLimits = (
    actor: Actor,
    value: z.infer<
        typeof createBackgroundSchema | typeof updateBackgroundSchema
    >,
    stored: Background | null
) =>
    assertCampaignLimits(
        actor,
        nestedLimitValues(value.choices),
        nestedLimitValues(stored?.choices)
    );

export const backgroundsResource = defineResource<
    Background,
    z.infer<typeof createBackgroundSchema>,
    z.infer<typeof updateBackgroundSchema>
>({
    kind: 'backgrounds',
    idParam: 'backgroundId',
    label: 'Backgrounds',
    description:
        'Backgrounds: ability scores, skills, tools and an origin feat.',
    path: '/backgrounds',
    listFields: ['originFeatId'],
    schemas: { create: createBackgroundSchema, update: updateBackgroundSchema },
    errors: [409, 422],
    access: { list: 'member', item: 'dm' },
    invalidates: [ReferenceKind.BACKGROUNDS],
    notFound: API_ERRORS.BACKGROUND_NOT_FOUND,
    list: async (actor) =>
        (await getCachedBackgrounds(actor.campaignId)).map(toBackgroundData),
    toItem: toBackgroundData,
    find: (actor, id) =>
        prisma.background.findFirst({
            where: { id, campaignId: actor.campaignId },
        }),
    checkLimits,
    async create(actor, data) {
        await checkLimits(actor, data, null);
        await assertName(actor.campaignId, data.name);
        await validateRefs(actor.campaignId, data.originFeatId, data.choices);

        return prisma.background.create({
            data: {
                ...data,
                campaignId: actor.campaignId,
                choices: toInputJson(data.choices),
                skillProficiencies: toInputJson(data.skillProficiencies),
                toolProficiencies: toInputJson(data.toolProficiencies),
            },
        });
    },
    async update(actor, existing, data) {
        if (data.name !== undefined)
            await assertName(actor.campaignId, data.name, existing.id);

        await checkLimits(actor, data, existing);
        await validateRefs(actor.campaignId, data.originFeatId, data.choices);

        if (
            data.choices !== undefined &&
            !jsonEqual(
                backgroundAsiRules(existing.choices),
                backgroundAsiRules(data.choices)
            ) &&
            (await backgroundInUse(actor.campaignId, existing.id))
        )
            throw new ContentError(API_ERRORS.BACKGROUND_ASI_IN_USE, 409);

        if (
            data.originFeatId !== undefined &&
            data.originFeatId !== existing.originFeatId
        ) {
            const load = async (id: string | null) =>
                id
                    ? backgroundAsiRules(
                          (
                              await prisma.feat.findFirst({
                                  where: { id, campaignId: actor.campaignId },
                                  select: { choices: true },
                              })
                          )?.choices
                      )
                    : [];

            const [before, after] = await Promise.all([
                load(existing.originFeatId),
                load(data.originFeatId),
            ]);

            if (
                !jsonEqual(before, after) &&
                (await backgroundInUse(actor.campaignId, existing.id))
            )
                throw new ContentError(API_ERRORS.BACKGROUND_ASI_IN_USE, 409);
        }

        const { choices, skillProficiencies, toolProficiencies, ...rest } =
            data;

        return prisma.background.update({
            where: { id: existing.id },
            data: {
                ...rest,
                ...(choices !== undefined && { choices: toInputJson(choices) }),
                ...(skillProficiencies !== undefined && {
                    skillProficiencies: toInputJson(skillProficiencies),
                }),
                ...(toolProficiencies !== undefined && {
                    toolProficiencies: toInputJson(toolProficiencies),
                }),
            },
        });
    },
    async remove(actor, existing) {
        if (await backgroundInUse(actor.campaignId, existing.id))
            throw new ContentError(API_ERRORS.BACKGROUND_IN_USE, 409);

        await prisma.background.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
});
