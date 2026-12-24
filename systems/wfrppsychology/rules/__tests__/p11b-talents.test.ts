import { describe, expect, it } from 'vitest';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AfterAttackCtx } from '@/lib/utils/rules/systems/types';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { canonRules } from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { hatredSl, wfrpHatredKill } from '@/systems/wfrppsychology/rules/passions';
import { wfrpFearRound } from '@/systems/wfrppsychology/rules/psychology';
import {
    type PsychologyState,
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

const chars = (base: Partial<typeof DEFAULT_CHARACTERISTICS.base>) => ({
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, ...base },
});

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = [],
    over: PsychologyState = {},
    base: Partial<typeof DEFAULT_CHARACTERISTICS.base> = {}
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return withPsychologyState(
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

        expect(psychologyState(marked!).hatredKill).toBe('Cultist');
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
        const plain = withPsychologyState(
            make('a', ParticipantSide.ALLY, [{ ...hatred, slAfterKill: undefined }]),
            { hatredKill: 'Cultist' }
        );

        expect(hatredSl(plain, cultist('t'))).toBe(1);
    });

    it('a mark whose Hatred is gone is dropped', () => {
        const stale = withPsychologyState(make('a', ParticipantSide.ALLY), {
            hatredKill: 'Cultist',
        });

        const foe = cultist('t');

        const out = wfrpHatredKill(afterAttack([stale, foe], foe));

        expect(
            psychologyState(out!.participants.find((p) => p.basicInfo.id === 'a')!)
                .hatredKill
        ).toBeUndefined();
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

        expect(psychologyState(ally).fear).toBeUndefined();
    });

    it('the leader mark outlasts the round: a later Fear re-test still uses Leadership', () => {
        const first = wfrpFearRound(
            field(make('hero', ParticipantSide.ALLY, [warLeader], {}, { fel: 80 })),
            { round: 1, rng: () => 0.495, rules: canonRules }
        ).participants;

        expect(psychologyState(first.find((p) => p.basicInfo.id === 'ally')!).fearTestBy).toBe('hero');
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

        expect(psychologyState(ally).fear).toBeDefined();
    });

    it('without the talent the ally tests with Cool', () => {
        const ally = round(field(make('hero', ParticipantSide.ALLY, [], {}, { fel: 80 })));

        expect(psychologyState(ally).fear).toBeDefined();
    });
});
