import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { coreTimedKey, dropHelpFrom } from '@/lib/utils/battle/actions/effects';
import { consumeRider } from '@/lib/utils/battle/d20-rider/held';
import { clearFallenEffects } from '@/lib/utils/battle/participant/fallen';
import {
    clearDeathSaves,
    DEATH_SAVES_TIMED_KEY,
    withDeathSaves,
} from '@/systems/deathsaves/rules/state';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const holding = (
    effects: ActiveEffect[],
    status?: BattleParticipant['combatStats']['status']
): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id: 'h' },
        combatStats: { ...p.combatStats, ...(status && { status }) },
        battleData: { ...p.battleData, activeEffects: effects },
    };
};

const ids = (p: BattleParticipant) =>
    p.battleData.activeEffects.map((e) => e.id);

describe('direct activeEffects removal cascades linked effects', () => {
    it('consumeRider drops the effect linked to the rider', () => {
        const out = consumeRider(
            [
                holding([
                    makeEffect('rider'),
                    makeEffect('dot', { linkedTo: 'rider' }),
                    makeEffect('other'),
                ]),
            ],
            'h',
            'rider'
        );

        expect(ids(out[0])).toEqual(['other']);
    });

    it('dropHelpFrom drops the effect linked to Help', () => {
        const key = coreTimedKey('help', 'x');

        const out = dropHelpFrom(
            [
                holding([
                    makeEffect('help', { abilityKey: key }),
                    makeEffect('linked', { linkedTo: 'help' }),
                    makeEffect('other'),
                ]),
            ],
            'x'
        );

        expect(ids(out[0])).toEqual(['other']);
    });

    it('clearDeathSaves drops the effect linked to the unconscious marker', () => {
        const p = withDeathSaves(
            holding([
                makeEffect('unc', { abilityKey: DEATH_SAVES_TIMED_KEY }),
                makeEffect('linked', { linkedTo: 'unc' }),
                makeEffect('other'),
            ]),
            { successes: 1, failures: 0, stable: false }
        );

        expect(ids(clearDeathSaves(p))).toEqual(['other']);
    });

    it('clearFallenEffects drops linked effects but keeps the kept ones', () => {
        const [out] = clearFallenEffects([
            holding(
                [makeEffect('a'), makeEffect('b', { linkedTo: 'a' })],
                CombatStatus.DEAD
            ),
        ]);

        expect(ids(out)).toEqual([]);
    });
});
