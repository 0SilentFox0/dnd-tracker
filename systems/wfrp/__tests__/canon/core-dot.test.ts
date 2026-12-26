import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { tickDots } from '@/lib/utils/battle/turn/start/dot-tick';
import { processStartOfTurn } from '@/lib/utils/battle/turn/start/turn-start';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const RULES = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const burning = (hp: number, tick?: 'turnEnd'): BattleParticipant => {
    const p = makeParticipant({ id: 'a', hp, maxHp: 20 });

    const burn: ActiveEffect = makeEffect('burn', {
        type: 'debuff',
        duration: 5,
        dotDamage: {
            damagePerRound: 6,
            damageType: 'fire',
            ...(tick && { tick }),
        },
    });

    return { ...p, battleData: { ...p.battleData, activeEffects: [burn] } };
};

const outcome = (p: BattleParticipant | undefined) => ({
    hp: p?.combatStats.currentHp,
    status: p?.combatStats.status,
    effects: p?.battleData.activeEffects.map((e) => e.name),
});

const atStart = (hp: number) =>
    outcome(
        processStartOfTurn(burning(hp), 2, [burning(hp)], () => 0.5, null, RULES)
            .participant
    );

const atEnd = (hp: number) =>
    outcome(
        tickDots([burning(hp, 'turnEnd')], 'a', { tick: 'turnEnd' }, {
            round: 2,
            rng: () => 0.5,
            rules: RULES,
        }).participants[0]
    );

describe('a core effect with damage over time in a base without temporary HP', () => {
    it.each([
        ['start', atStart],
        ['end', atEnd],
    ])('at the %s of the turn it takes Wounds, and its overkill is no Critical Wound', (_when, run) => {
        expect(run(10)).toEqual({
            hp: 4,
            status: CombatStatus.ACTIVE,
            effects: ['burn'],
        });
        expect(run(4)).toMatchObject({ hp: 0, status: CombatStatus.ACTIVE });
        expect(run(4).effects).toEqual(run(6).effects);
        expect(run(0)).toEqual({
            hp: 0,
            status: CombatStatus.ACTIVE,
            effects: ['burn'],
        });
    });
});
