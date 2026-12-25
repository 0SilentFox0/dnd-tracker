import { beforeAll, describe, expect, it, vi } from 'vitest';

import { d6poolCampaign } from './helpers/d6pool-campaign';

import { ParticipantSide } from '@/lib/constants/battle';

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

describe('a creature summoned in the bare base', () => {
    it('comes with health and attacks and nothing of 5e to roll or spend', async () => {
        const { buildInlineSummon } = await import(
            '@/lib/utils/battle/summon/inline-summon'
        );

        const { placed } = await import(
            '@/lib/utils/battle/__tests__/fixtures/placed'
        );

        const owner = placed('o', {
            side: ParticipantSide.ALLY,
            hp: 10,
            attacks: [],
            at: { x: 1, y: 1 },
        });

        const summoned = await buildInlineSummon({
            req: {
                ownerId: 'o',
                count: 1,
                inline: { name: 'Rat', hp: 3, ac: 10, size: 'small' },
            } as never,
            owner,
            order: [owner],
            number: 1,
            opts: {
                campaignId: 'c1',
                battleId: 'b1',
                rules: campaign.rules,
            },
        });

        expect(summoned.combatStats.maxHp).toBe(3);
        expect(summoned.combatStats.currentHp).toBe(3);
        expect(summoned.abilities.savingThrows ?? {}).toEqual({});
        expect(summoned.abilities.legendaryActions ?? 0).toBe(0);
        expect(summoned.abilities.legendaryResistances ?? 0).toBe(0);
        expect(summoned.spellcasting?.knownSpells ?? []).toEqual([]);
    });

    // from-unit.ts gives every creature the `universal` pool of slots
    it.todo('has no pool of spell slots where the base has none');
});
