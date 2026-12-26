import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { coreTimedKey, dropHelpFrom } from '@/lib/utils/battle/actions/effects';
import { clearFallenEffects } from '@/lib/utils/battle/participant/presence/fallen';
import { consumeRider } from '@/systems/d20/rules/rider/held';
import {
    clearDeathSaves,
    DEATH_SAVES_TIMED_KEY,
    withDeathSaves,
} from '@/systems/deathsaves/rules/state';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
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

    it('clearFallenEffects drops linked effects', () => {
        const [out] = clearFallenEffects([
            holding(
                [makeEffect('a'), makeEffect('b', { linkedTo: 'a' })],
                CombatStatus.DEAD
            ),
        ]);

        expect(ids(out)).toEqual([]);
    });

    it('clearFallenEffects keeps a kept effect even when linked to a removed one', () => {
        const [out] = clearFallenEffects(
            [
                holding(
                    [
                        makeEffect('a'),
                        makeEffect('keep', {
                            abilityKey: 'wfrp:cond:bleeding',
                            linkedTo: 'a',
                        }),
                    ],
                    CombatStatus.UNCONSCIOUS
                ),
            ],
            WFRP_RULES
        );

        expect(ids(out)).toEqual(['keep']);
    });

    it('clearFallenEffects restores maxHp when exhaustion is removed on fall', () => {
        const p = holding(
            [
                makeEffect('ex', {
                    effects: [
                        { type: 'exhaustion', value: 4 },
                    ] as ActiveEffect['effects'],
                    exhaustionHpHalved: 20,
                }),
            ],
            CombatStatus.DEAD
        );

        const [out] = clearFallenEffects([
            { ...p, combatStats: { ...p.combatStats, maxHp: 20 } },
        ]);

        expect(ids(out)).toEqual([]);
        expect(out.combatStats.maxHp).toBe(40);
    });
});
