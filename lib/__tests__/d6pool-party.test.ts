import { beforeAll, describe, expect, it, vi } from 'vitest';

import { d6poolCampaign } from './helpers/d6pool-campaign';

vi.mock('@/lib/utils/rules/systems/meta', async (importOriginal) => {
    const { withD6poolMeta } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolMeta(await importOriginal());
});

let campaign: Awaited<ReturnType<typeof d6poolCampaign>>;

beforeAll(async () => {
    campaign = await d6poolCampaign();
}, 60_000);

describe('the party the assistant reads in the bare base', () => {
    it('has no class and no armor class', async () => {
        const { prisma } = await import('@/lib/db');

        await prisma.character.create({
            data: {
                id: 'h1',
                campaignId: 'c1',
                type: 'player',
                controlledBy: 'dm',
                status: 'active',
                name: 'Ann',
                level: 1,
                class: 'Knight',
                race: 'Human',
                armorClass: 10,
            } as never,
        });

        const { partySummary } = await import(
            '@/lib/server/assistant/reads/party'
        );

        const [member] = await partySummary('c1', undefined, campaign.rules);

        expect(member).toMatchObject({ name: 'Ann', race: 'Human' });
        expect(member).not.toHaveProperty('class');
        expect(member).not.toHaveProperty('armorClass');
    });
});
