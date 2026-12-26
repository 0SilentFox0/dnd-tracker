import { describe, expect, it } from 'vitest';

import { trait } from './fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { deniesAdvantage } from '@/systems/wfrp/rules/combat/maneuvers/deny-advantage';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { canonRules } from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import type { WfrpParticipantState } from '@/systems/wfrp/rules/slots';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { isPsychImmune } from '@/systems/wfrp/rules/traits/psych-immune';
import type { BattleParticipant } from '@/types/battle';

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = [],
    over: Partial<WfrpParticipantState> = {}
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return withWfrpState(
        {
            ...p,
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS),
            },
        },
        over
    );
};

describe('E-ADV: Advantage denial', () => {
    const undead = { kind: 'wfrpCreature', trait: 'undead' };

    const carrier = make('t', ParticipantSide.ENEMY, [
        { kind: 'wfrpDenyAdvantage', attackerTags: ['undead'] },
    ]);

    it('applies to attackers with the tag only', () => {
        expect(deniesAdvantage(carrier, make('u', ParticipantSide.ALLY, [undead]))).toBe(true);
        expect(deniesAdvantage(carrier, make('l', ParticipantSide.ALLY))).toBe(false);
    });

    it('is carried by the attack setup', () => {
        const ctx = (attacker: BattleParticipant) => ({
            attacker,
            target: carrier,
            attack: { id: 'w', type: 'melee' } as never,
            participants: [attacker, carrier],
            rules: canonRules,
            rng: () => 0.5,
        });

        const ghoul = withWfrpState(make('u', ParticipantSide.ALLY, [undead]), {
            momentum: true,
        });

        expect(buildAttackSetup(ctx(ghoul)).advantageDenied).toBe(true);
        expect(buildAttackSetup(ctx(make('l', ParticipantSide.ALLY))).advantageDenied).toBe(false);
    });
});

describe('E-BEL: Belligerent', () => {
    const belligerent = { kind: 'wfrpCreature', trait: 'belligerent' };

    it('ignores Fear while it holds Momentum', () => {
        const withMomentum = make('b', ParticipantSide.ALLY, [belligerent], { momentum: true });

        expect(isPsychImmune([withMomentum], 'b', canonRules)).toBe(true);
    });

    it('is afraid like anyone else without Momentum', () => {
        const calm = make('b', ParticipantSide.ALLY, [belligerent]);

        expect(isPsychImmune([calm], 'b', canonRules)).toBe(false);
    });
});
