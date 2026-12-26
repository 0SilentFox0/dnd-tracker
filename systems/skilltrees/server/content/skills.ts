import type { Skill as SkillRow } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    assertCampaignEffects,
    assertCampaignRefs,
    defineResource,
    parseInput,
    prisma,
    ReferenceKind,
    storedEffectOwners,
} from '@/lib/server/systems/kit';
import { abilitiesJson } from '@/lib/utils/battle/kit';
import { skillEditView } from '@/systems/skilltrees/rules/form/edit-view';
import {
    type CreateSkillInput,
    createSkillSchema,
    listSkillsQuerySchema,
    type UpdateSkillInput,
    updateSkillSchema,
} from '@/systems/skilltrees/rules/schemas/skills';
import { buildSkillUpdateData } from '@/systems/skilltrees/server/content/build-skill-update-data';
import { formatSkillResponse } from '@/systems/skilltrees/server/content/format-skill-response';
import { readSkillsList } from '@/systems/skilltrees/server/content/read-skills-list';

const withRefs = { spell: true, spellGroup: true, grantedSpell: true } as const;

async function assertRefs(
    campaignId: string,
    data: {
        spellData?: {
            spellId?: string | null;
            grantedSpellId?: string | null;
            spellGroupId?: string | null;
        };
        mainSkillData?: { mainSkillId?: string | null };
    }
) {
    await assertCampaignRefs(campaignId, {
        spell: [data.spellData?.spellId, data.spellData?.grantedSpellId],
        spellGroup: data.spellData?.spellGroupId,
        mainSkill: data.mainSkillData?.mainSkillId,
    });
}

export const skillsResource = defineResource<
    SkillRow,
    CreateSkillInput,
    UpdateSkillInput
>({
    kind: 'skills',
    listFields: ['mainSkillId'],
    idParam: 'skillId',
    label: 'Skills',
    description:
        'Skill library: description, icon, link to a branch and spells, abilities.',
    path: '/skills',
    http: {
        collection: ['GET', 'POST', 'DELETE'],
        item: ['GET', 'PATCH', 'DELETE'],
    },
    schemas: {
        create: createSkillSchema,
        update: updateSkillSchema,
        query: listSkillsQuerySchema,
    },
    access: { list: 'member', item: 'member' },
    invalidates: [ReferenceKind.SKILLS],
    notFound: API_ERRORS.SKILL_NOT_FOUND,
    async list(actor, query) {
        const { mainSkillId } = parseInput(
            listSkillsQuerySchema,
            Object.fromEntries(query),
            API_ERRORS.INVALID_QUERY
        );

        if (mainSkillId) {
            return prisma.skill.findMany({
                where: { campaignId: actor.campaignId, mainSkillId },
                select: { id: true, name: true, icon: true, description: true },
                orderBy: { createdAt: 'desc' },
            });
        }

        return readSkillsList(actor.campaignId);
    },
    find: (actor, id, purpose) =>
        prisma.skill.findFirst({
            where: { id, campaignId: actor.campaignId },
            ...(purpose === 'read' && { include: withRefs }),
        }),
    toItem: (row) => formatSkillResponse(row),
    editView: (row) => skillEditView(formatSkillResponse(row)),
    async create(actor, data) {
        await assertRefs(actor.campaignId, data);
        await assertCampaignEffects(actor, data.abilities);

        const { basicInfo, spellData, mainSkillData } = data;

        return prisma.skill.create({
            data: {
                campaignId: actor.campaignId,
                image: data.image ?? null,
                appearanceDescription: data.appearanceDescription || null,
                ...(data.abilities && {
                    abilities: abilitiesJson(data.abilities),
                }),
                name: basicInfo.name,
                description: basicInfo.description || null,
                icon: basicInfo.icon || null,
                spellId: spellData.spellId || null,
                spellGroupId: spellData.spellGroupId || null,
                grantedSpellId: spellData.grantedSpellId || null,
                mainSkillId: mainSkillData.mainSkillId || null,
                spellNewSpellId: spellData.grantedSpellId || null,
            },
            include: withRefs,
        });
    },
    async update(actor, existing, data) {
        await assertRefs(actor.campaignId, data);
        await assertCampaignEffects(
            actor,
            data.abilities,
            storedEffectOwners(existing.abilities)
        );

        return prisma.skill.update({
            where: { id: existing.id },
            data: buildSkillUpdateData(data),
            include: withRefs,
        });
    },
    async remove(actor, existing) {
        await prisma.skill.deleteMany({
            where: { id: existing.id, campaignId: actor.campaignId },
        });
    },
    removeAll: async (actor) =>
        (
            await prisma.skill.deleteMany({
                where: { campaignId: actor.campaignId },
            })
        ).count,
});
