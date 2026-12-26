import { expect, it } from 'vitest';

import {
    createCampaignSchema,
    updateCampaignSchema,
} from '@/lib/schemas/campaign/campaigns';
import {
    cloneCampaignSchema,
    saveAsTemplateSchema,
} from '@/lib/schemas/content/templates';

it('accepts allowlisted content locale only for creation and clone', () => {
    for (const schema of [createCampaignSchema, cloneCampaignSchema]) {
        expect(
            schema.parse({ name: 'N', templateId: 't', contentLocale: 'uk' })
        ).toMatchObject({
            contentLocale: 'uk',
        });
        expect(
            schema.safeParse({
                name: 'N',
                templateId: 't',
                contentLocale: 'fr',
            }).success
        ).toBe(false);
    }
    expect(
        saveAsTemplateSchema.parse({ name: 'N', contentLocale: 'uk' })
    ).not.toHaveProperty('contentLocale');
    expect(
        updateCampaignSchema.parse({ contentLocale: 'uk' })
    ).not.toHaveProperty('contentLocale');
});
