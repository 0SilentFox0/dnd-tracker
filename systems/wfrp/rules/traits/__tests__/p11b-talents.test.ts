import { describe, expect, it } from 'vitest';

import { wfrpFearRound } from '@/systems/wfrppsychology/rules/psychology';
import { trait } from './fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AfterAttackCtx } from '@/lib/utils/rules/systems/types';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { deniesAdvantage } from '@/systems/wfrp/rules/combat/deny-advantage';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { canonRules } from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import type { WfrpParticipantState } from '@/systems/wfrp/rules/slots';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { hatredSl, wfrpHatredKill } from '@/systems/wfrppsychology/rules/passions';
import { isPsychImmune } from '@/systems/wfrp/rules/traits/psych-immune';
import type { BattleParticipant } from '@/types/battle';

const chars = (base: Partial<typeof DEFAULT_CHARACTERISTICS.base>) => ({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, ...base },
});

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = [],
    over: Partial<WfrpParticipantState> = {},
    base: Partial<typeof DEFAULT_CHARACTERISTICS.base> = {}
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return withWfrpState(
        { ...p, abilities: { ...p.abilities, ...wfrpAbilitiesOf(chars(base)) } },
        over
    );
};

const hatred = { kind: 'wfrpPassion', passion: 'hatred', group: 'Cultist', slAfterKill: 2 };

const cultist = (id: string) => ({
    ...make(id, ParticipantSide.ENEMY),
    abilities: { ...make(id, ParticipantSide.ENEMY).abilities, race: 'Cultist' },
});

const afterAttack = (
    participants: BattleParticipant[],
    defenderBefore: BattleParticipant
): AfterAttackCtx => ({
    participants,
    attackerId: 'a',
    defenderId: defenderBefore.basicInfo.id,
    defenderBefore,
    first: true,
    round: 1,
    rules: canonRules,
    counterStrike: () => null,
});

const down = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, currentHp: 0, status: CombatStatus.DEAD },
});

describe('E-KILL: Hatred +2 SL after a kill', () => {
    const hero = make('a', ParticipantSide.ALLY, [hatred]);

    it('is +1 until a group member falls, then +2', () => {
        const foe = cultist('t');

        expect(hatredSl(hero, foe)).toBe(1);

        const out = wfrpHatredKill(afterAttack([hero, down(foe)], foe));

        const marked = out?.participants.find((p) => p.basicInfo.id === 'a');

        expect(wfrpState(marked!).hatredKill).toBe('Cultist');
        expect(hatredSl(marked!, foe)).toBe(2);
    });

    it('killing someone outside the group stays +1', () => {
        const other = make('t', ParticipantSide.ENEMY);

        expect(wfrpHatredKill(afterAttack([hero, down(other)], other))).toBeNull();
        expect(hatredSl(hero, cultist('c'))).toBe(1);
    });

    it('a foe that is still up leaves the mark alone', () => {
        const foe = cultist('t');

        expect(wfrpHatredKill(afterAttack([hero, foe], foe))).toBeNull();
    });

    it('Hatred without slAfterKill never gets the +2', () => {
        const plain = withWfrpState(
            make('a', ParticipantSide.ALLY, [{ ...hatred, slAfterKill: undefined }]),
            { hatredKill: 'Cultist' }
        );

        expect(hatredSl(plain, cultist('t'))).toBe(1);
    });

    it('a mark whose Hatred is gone is dropped', () => {
        const stale = withWfrpState(make('a', ParticipantSide.ALLY), {
            hatredKill: 'Cultist',
        });

        const foe = cultist('t');

        const out = wfrpHatredKill(afterAttack([stale, foe], foe));

        expect(
            wfrpState(out!.participants.find((p) => p.basicInfo.id === 'a')!)
                .hatredKill
        ).toBeUndefined();
    });
});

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

describe('E-WL: War Leader', () => {
    const warLeader = { kind: 'wfrpTalent', talent: 'warLeader' };

    const fear = { foe: { rating: 2, sl: 0, round: 0 } };

    const field = (leader: BattleParticipant) => [
        leader,
        make('ally', ParticipantSide.ALLY, [], { fear, fearTestBy: 'hero' }, { wp: 20 }),
        make('foe', ParticipantSide.ENEMY, [{ kind: 'wfrpPsychology', psychology: 'fear', value: 2 }]),
    ];

    const round = (ps: BattleParticipant[]) =>
        wfrpFearRound(ps, { round: 1, rng: () => 0.495, rules: canonRules })
            .participants.find((p) => p.basicInfo.id === 'ally')!;

    it('the ally tests Fear with the leader Leadership', () => {
        const ally = round(field(make('hero', ParticipantSide.ALLY, [warLeader], {}, { fel: 80 })));

        expect(wfrpState(ally).fear).toBeUndefined();
    });

    it('the leader mark outlasts the round: a later Fear re-test still uses Leadership', () => {
        const first = wfrpFearRound(
            field(make('hero', ParticipantSide.ALLY, [warLeader], {}, { fel: 80 })),
            { round: 1, rng: () => 0.495, rules: canonRules }
        ).participants;

        expect(wfrpState(first.find((p) => p.basicInfo.id === 'ally')!).fearTestBy).toBe('hero');
    });

    it('a Broken leader falls back to the ally Cool', () => {
        const leader = make('hero', ParticipantSide.ALLY, [warLeader], {}, {
            fel: 80,
        });

        const hero = applyWfrpConditionTo(leader, {
            key: 'broken',
            round: 1,
            sourceName: 'x',
        }).participant;

        const ally = round(field(hero));

        expect(wfrpState(ally).fear).toBeDefined();
    });

    it('without the talent the ally tests with Cool', () => {
        const ally = round(field(make('hero', ParticipantSide.ALLY, [], {}, { fel: 80 })));

        expect(wfrpState(ally).fear).toBeDefined();
    });
});
