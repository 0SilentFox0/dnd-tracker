import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { grantBoundAttacks } from '@/lib/utils/battle/attack/attacks-left';
import { attackSourceOf } from '@/lib/utils/battle/attack/source';
import { chooseMove } from '@/lib/utils/battle/simulation/tactics';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { duelist, SWORD } from '@/lib/workers/battle-sim/__tests__/fixtures';

describe('chooseMove', () => {
    it('spends an attack bound to a weapon with that weapon', () => {
        const claw = { ...SWORD, id: 'claw', name: 'Claw' };

        const base = duelist('a', ParticipantSide.ALLY, {
            attacks: [SWORD, claw],
        });

        const actor = grantBoundAttacks(
            base,
            attackSourceOf(claw).attackSourceId as string,
            1
        );

        const move = chooseMove(
            {
                actor,
                order: [actor, duelist('b', ParticipantSide.ENEMY)],
                round: 1,
                rules: DEFAULT_RULES,
                spells: new Map(),
            },
            new Set()
        );

        expect(move?.body).toMatchObject({ attackId: 'claw' });
    });

    it('keeps attacking a foe that is in the fight without health', () => {
        const actor = duelist('a', ParticipantSide.ALLY);

        const move = chooseMove(
            {
                actor,
                order: [
                    actor,
                    duelist('b', ParticipantSide.ENEMY, { hp: 0 }),
                ],
                round: 1,
                rules: DEFAULT_RULES,
                spells: new Map(),
            },
            new Set()
        );

        expect(move?.body).toMatchObject({ targetIds: ['b'] });
    });
});
