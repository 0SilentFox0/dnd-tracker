import { describe, expect, it } from 'vitest';

import { wfrpPsychology } from '@/systems/wfrppsychology/rules/psychology';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import type { BattleParticipant } from '@/types/battle';

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[]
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

const undead = () =>
    make('u', ParticipantSide.ALLY, [
        { kind: 'wfrpCreature', trait: 'undead' },
        { kind: 'flag', flag: 'conditionImmunity', conditions: 'all' },
    ]);

const reaper = (extra: object = {}) =>
    make('r', ParticipantSide.ENEMY, [
        { kind: 'wfrpPsychology', psychology: 'fear', value: 1, ...extra },
    ]);

const testers = (ps: BattleParticipant[]) =>
    wfrpPsychology(ps, { round: 1, rng: () => 0.1 }).testerIds;

describe('wfrpPsychology ignoreImmunity', () => {
    it('Undead roll against a source that ignores their immunity', () => {
        expect(testers([undead(), reaper({ ignoreImmunity: ['undead'] })])).toEqual(['u']);
    });

    it('Undead stay immune without the field', () => {
        expect(testers([undead(), reaper()])).toEqual([]);
    });

    it('the field does not lift immunity of non-Undead', () => {
        const immune = make('i', ParticipantSide.ALLY, [
            { kind: 'flag', flag: 'conditionImmunity', conditions: 'all' },
        ]);

        expect(testers([immune, reaper({ ignoreImmunity: ['undead'] })])).toEqual([]);
    });
});
