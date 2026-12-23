import { describe, expect, it } from 'vitest';

import { resolveSpellSlotsFromCharacter } from '../from-character-spell-slots';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { heroSlotViews } from '@/lib/utils/battle/view';
import { packSpellSlots } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const slotsOf = (race: string, level: number) =>
    resolveSpellSlotsFromCharacter(
        { race, level, spellSlots: {}, campaignId: 'c1' } as unknown as CharacterFromPrisma,
        {
            racesByName: {
                Orcs: { spellSlotProgression: packSpellSlots('orcs') },
                Humans: { spellSlotProgression: packSpellSlots('humans') },
            },
            campaign: { maxLevel: 20 },
        } as unknown as CampaignSpellContext
    );

describe('a race without spell slots', () => {
    it.each([1, 7, 15])('an orc hero of level %i derives no slots', async (level) => {
        const slots = await slotsOf('Orcs', level);

        expect(Object.values(slots).every((s) => s.max === 0)).toBe(true);
    });

    it('the battle HUD has no slot pills for him, while another race keeps them', async () => {
        const hud = async (race: string) =>
            heroSlotViews(
                createMockParticipant({
                    spellcasting: {
                        spellSlots: await slotsOf(race, 5),
                        knownSpells: [],
                    },
                } as never)
            );

        expect(await hud('Orcs')).toEqual([]);
        expect((await hud('Humans')).length).toBeGreaterThan(0);
    });
});
