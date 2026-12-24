import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { heroSlotViews } from '@/lib/utils/battle/view';
import type { HeroRaceRow } from '@/lib/utils/rules/systems/types';
import { packSpellSlots } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import { heroSlots } from '@/systems/d20/rules/hero/slots';

const slotsOf = (race: 'orcs' | 'humans', level: number) =>
    heroSlots({ level, spellSlots: {} }, [], {
        spellSlotProgression: packSpellSlots(race),
    } as unknown as HeroRaceRow);

describe('a race without spell slots', () => {
    it.each([1, 7, 15])('an orc hero of level %i derives no slots', (level) => {
        const slots = slotsOf('orcs', level);

        expect(Object.values(slots).every((s) => s.max === 0)).toBe(true);
    });

    it('the battle HUD has no slot pills for him, while another race keeps them', () => {
        const hud = (race: 'orcs' | 'humans') =>
            heroSlotViews(
                createMockParticipant({
                    spellcasting: {
                        spellSlots: slotsOf(race, 5),
                        knownSpells: [],
                    },
                } as never)
            );

        expect(hud('orcs')).toEqual([]);
        expect(hud('humans').length).toBeGreaterThan(0);
    });
});
