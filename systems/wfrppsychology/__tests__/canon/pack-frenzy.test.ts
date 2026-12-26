import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { withStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { WfrpPassionSchema } from '@/systems/wfrp/rules/abilities/effects-creature';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { wfrpFrenzyReset } from '@/systems/wfrppsychology/rules/passions';
import { withPsychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = []
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return {
        ...p,
        abilities: { ...p.abilities, ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS) },
    };
};

const frenzied = (p: BattleParticipant) =>
    withPsychologyState(p, { frenzy: true });

describe('Pack Frenzy fury', () => {
    const furious = () =>
        frenzied(
            make('a', ParticipantSide.ALLY, [
                { kind: 'wfrpPassion', passion: 'frenzy', fury: true },
            ])
        );

    const mitigate = (attacker: BattleParticipant, rolls: number[]) => {
        const queue = [...rolls];

        return mitigateWfrpDamage({
            attacker: withStats(attacker, { sb: 0 }),
            target: withStats(make('t', ParticipantSide.ENEMY), { sb: 0, tb: 0 }),
            weapon: 4,
            amount: 5,
            margin: 1,
            location: 'body',
            crit: false,
            rng: () => (queue.shift() ?? 0.5) - 0.001,
            rules: WFRP_RULES,
            attack: {
                id: 'w',
                name: 'w',
                type: AttackType.MELEE,
                attackBonus: 0,
                damageDice: '',
                damageType: 'physical',
            } as BattleAttack,
        });
    };

    it('only frenzy accepts fury', () => {
        expect(
            WfrpPassionSchema.safeParse({ kind: 'wfrpPassion', passion: 'frenzy', fury: true })
                .success
        ).toBe(true);
        expect(
            WfrpPassionSchema.safeParse({ kind: 'wfrpPassion', passion: 'hatred', group: 'x', fury: true })
                .success
        ).toBe(false);
    });

    it('grants no free attack', () => {
        expect(wfrpFrenzyReset(furious(), 'turn').battleData.attacksLeft).toBeUndefined();
    });

    it('the first melee hit adds a d10 instead of +1', () => {
        const hit = mitigate(furious(), [0.4]);

        expect(hit.amount).toBe(5 + 4);
        expect(hit.steps.map((s) => s.key)).toContain('frenzy');
    });

    it('a 10 explodes', () => {
        expect(mitigate(furious(), [1, 0.3]).amount).toBe(5 + 10 + 3);
    });

    it('the second hit of the turn adds nothing', () => {
        const hitBefore = withWfrpState(furious(), { meleeHit: true });

        expect(mitigate(hitBefore, [0.9]).amount).toBe(5);
    });
});
