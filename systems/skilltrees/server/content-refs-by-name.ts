import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/server/systems/kit';
import type { ContentKindServer } from '@/lib/server/systems/types';

export const MAIN_SKILL_REF: NonNullable<ContentKindServer['ref']> = {
    name: 'mainSkill',
    message: API_ERRORS.FOREIGN_MAIN_SKILL,
    count: (campaignId, ids) =>
        prisma.mainSkill.count({ where: { campaignId, id: { in: ids } } }),
};

export const SKILL_REF: NonNullable<ContentKindServer['ref']> = {
    name: 'skill',
    message: API_ERRORS.FOREIGN_SKILL,
    count: (campaignId, ids) =>
        prisma.skill.count({ where: { campaignId, id: { in: ids } } }),
};
