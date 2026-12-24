import { beforeAll, describe, expect, it, vi } from 'vitest';

import { EDGE_MAX } from './fixtures/d6pool/definition';
import { d6poolCampaign } from './helpers/d6pool-campaign';

vi.mock('@/lib/utils/rules/systems/meta', async (importOriginal) => {
    const { withD6poolMeta } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolMeta(await importOriginal());
});
vi.mock('next/cache', () => ({
    unstable_cache: (load: () => unknown) => load,
    revalidateTag: vi.fn(),
}));

let campaign: Awaited<ReturnType<typeof d6poolCampaign>>;

beforeAll(async () => {
    campaign = await d6poolCampaign();
}, 60_000);

const BUILD = {
    level: 5,
    class: 'Wizard',
    classes: [{ classId: 'wizard', level: 5 }],
    spellcastingAbility: 'intelligence',
    spellSlots: { '1': { max: 4, current: 4 } },
    backgroundId: 'sage',
    backgroundChoices: { tool: [{ id: 'dice' }] },
};

const NO_BUILD = {
    level: 1,
    class: '',
    classes: [],
    spellcastingAbility: null,
    spellSlots: {},
    backgroundId: null,
    backgroundChoices: {},
    raceChoices: {},
    feats: [],
    seenLevel: null,
};

const row = (id: string) =>
    campaign.db.character.findUniqueOrThrow({ where: { id } });

describe('a base without a hero build', () => {
    it('ignores classes, slots, the background and picks of a new hero', async () => {
        const { id } = await campaign.createHero({
            ...BUILD,
            raceChoices: { lineage: [{ id: 'elf' }] },
            feats: [{ id: 'alert', source: 'origin' }],
        });

        expect(await row(id)).toMatchObject({
            ...NO_BUILD,
            characteristics: { pool: 4 },
            resources: { edge: EDGE_MAX },
        });
    });

    it('ignores them in an edit and saves the rest', async () => {
        const { id } = await campaign.createHero();

        await campaign.run(
            'patch',
            { ...BUILD, name: 'Eve', characteristics: { pool: 6 } },
            id
        );

        expect(await row(id)).toMatchObject({
            ...NO_BUILD,
            name: 'Eve',
            characteristics: { pool: 6 },
        });
    });

    it('has no choices operation', async () => {
        const { id } = await campaign.createHero();

        await expect(
            campaign.run('choices', { raceChoices: {} }, id)
        ).rejects.toMatchObject({ status: 404 });
    });
});
