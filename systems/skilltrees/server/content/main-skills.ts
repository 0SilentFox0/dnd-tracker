import type { MainSkill as MainSkillRow } from '@prisma/client';
import type { z } from 'zod';

import { getCachedMainSkills } from './queries';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    assertCampaignRefs,
    defineResource,
    prisma,
    ReferenceKind,
} from '@/lib/server/systems/kit';
import {
    detachRefs,
    persistInlineImage,
} from '@/lib/server/systems/kit/content';
import {
    createMainSkillSchema,
    updateMainSkillSchema,
} from '@/systems/skilltrees/rules/schemas/main-skills';

export const mainSkillsResource = defineResource<
    MainSkillRow,
    z.infer<typeof createMainSkillSchema>,
    z.infer<typeof updateMainSkillSchema>
>({
    kind: 'main-skills',
    listFields: ['role', 'spellGroupId'],
    idParam: 'mainSkillId',
    label: 'Main skills',
    description:
        'Progression branches (attack, magic, leadership…): role, colour, icon, school of magic.',
    path: '/main-skills',
    http: { collection: ['GET', 'POST'], item: ['GET', 'PATCH', 'DELETE'] },
    schemas: { create: createMainSkillSchema, update: updateMainSkillSchema },
    access: { list: 'member', item: 'dm' },
    invalidates: [ReferenceKind.MAIN_SKILLS, ReferenceKind.SKILLS],
    notFound: API_ERRORS.NOT_FOUND,
    list: (actor) => getCachedMainSkills(actor.campaignId),
    find: (actor, id) =>
        prisma.mainSkill.findFirst({
            where: { id, campaignId: actor.campaignId },
        }),
    prepareCreate: async (actor, data) => ({
        ...data,
        icon: await persistInlineImage(actor.campaignId, data.icon),
    }),
    prepareUpdate: async (actor, _existing, data) => ({
        ...data,
        icon: await persistInlineImage(actor.campaignId, data.icon),
    }),
    async create(actor, data) {
        await assertCampaignRefs(actor.campaignId, {
            spellGroup: data.spellGroupId,
        });

        return prisma.mainSkill.create({
            data: {
                campaignId: actor.campaignId,
                name: data.name,
                color: data.color,
                icon: data.icon || null,
                isEnableInSkillTree: data.isEnableInSkillTree ?? false,
                spellGroupId: data.spellGroupId || null,
                role: data.role ?? null,
            },
        });
    },
    async update(actor, existing, data) {
        await assertCampaignRefs(actor.campaignId, {
            spellGroup: data.spellGroupId,
        });

        return prisma.mainSkill.update({
            where: { id: existing.id },
            data: {
                name: data.name,
                color: data.color,
                icon: data.icon,
                isEnableInSkillTree: data.isEnableInSkillTree,
                spellGroupId:
                    data.spellGroupId !== undefined
                        ? data.spellGroupId || null
                        : undefined,
                role: data.role,
            },
        });
    },
    async remove(actor, existing) {
        await detachRefs(prisma, actor.campaignId, 'mainSkill', [existing.id]);
        await prisma.mainSkill.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
});
