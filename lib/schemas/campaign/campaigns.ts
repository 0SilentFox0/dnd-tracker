import { z } from 'zod';

import {
    CampaignStatus,
    CampaignVisibility,
} from '@/lib/constants/campaign/campaigns';
import { normalizeInviteCode } from '@/lib/utils/campaigns/invite-link';
import { RULE_PRESET_IDS } from '@/lib/utils/rules/presets/ids';
import { MODULE_ID_RE } from '@/lib/utils/rules/systems/catalog';
import { TEMPLATE_CONTENT_LOCALES } from '@/lib/utils/templates/manifest';

export const createCampaignSchema = z
    .object({
        name: z.string().min(1).max(100),
        description: z.string().optional(),
        maxLevel: z.number().min(1).max(30).optional(),
        allowPlayerEdit: z.boolean().optional(),
        critChoiceByDm: z.boolean().default(false),
        templateId: z.string().min(1).optional(),
        contentLocale: z.enum(TEMPLATE_CONTENT_LOCALES).optional(),
        rulesPreset: z.enum(RULE_PRESET_IDS).optional(),
        system: z
            .strictObject({
                key: z.string().min(1),
                modules: z
                    .array(z.string().regex(MODULE_ID_RE))
                    .max(32)
                    .optional(),
            })
            .optional(),
    })
    .superRefine((data, ctx) => {
        if (data.system && data.templateId)
            ctx.addIssue({
                code: 'custom',
                path: ['system'],
                message: 'validation.systemWithTemplate',
            });

        if (!data.system && !data.templateId)
            ctx.addIssue({
                code: 'custom',
                path: ['system'],
                message: 'validation.systemRequired',
            });
    });

export const updateCampaignSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().optional().nullable(),
    coverImage: z.string().max(5_500_000).nullable().optional(),
    maxLevel: z.number().min(1).max(30).optional(),
    allowPlayerEdit: z.boolean().optional(),
    critChoiceByDm: z.boolean().optional(),
    acquaintancesEnabled: z.boolean().optional(),
    mapLibraryEnabled: z.boolean().optional(),
    status: z.enum([CampaignStatus.ACTIVE, CampaignStatus.ARCHIVED]).optional(),
    visibility: z
        .enum([CampaignVisibility.PRIVATE, CampaignVisibility.OFFICIAL])
        .optional(),
});

export const joinCampaignSchema = z.object({
    inviteCode: z.string().trim().min(1).transform(normalizeInviteCode),
});
