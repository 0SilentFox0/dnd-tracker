import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    controlledByDm,
    isPlayed,
    withoutDmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';

const { ALLY, ENEMY } = ParticipantSide;

const DMS = ['dm-user', 'co-dm'];

const of = (controlledBy: string, side: ParticipantSide = ALLY) => {
    const p = makeParticipant({ id: `${controlledBy}-${side}`, side });

    return { ...p, basicInfo: { ...p.basicInfo, controlledBy } };
};

describe('whose creature it is', () => {
    it.each([
        [CONTROLLED_BY_DM, DMS, true],
        [CONTROLLED_BY_DM, null, true],
        ['dm-user', 'dm-user', true],
        ['co-dm', DMS, true],
        ['co-dm', 'dm-user', false],
        ['u1', DMS, false],
        ['u1', null, false],
    ])('%s with the DMs %s: of a DM is %s', (owner, dms, expected) => {
        expect(controlledByDm(of(owner), dms)).toBe(expected);
    });

    it.each([
        ['u1', ALLY, true],
        ['u1', ENEMY, true],
        ['co-dm', ALLY, true],
        ['co-dm', ENEMY, false],
        [CONTROLLED_BY_DM, ALLY, false],
    ])('%s on the side %s is played as a hero: %s', (owner, side, expected) => {
        expect(isPlayed(of(owner, side), DMS)).toBe(expected);
    });

    it('the ids of the DMs do not leave, the rest is the same object', () => {
        const [mine, boss, unit] = [of('u1'), of('co-dm', ENEMY), of('dm')];

        const list = [mine, boss, unit];

        const sent = withoutDmIds(list, DMS);

        expect(sent.map((p) => p.basicInfo.controlledBy)).toEqual([
            'u1',
            'dm',
            'dm',
        ]);
        expect([sent[0], sent[2]]).toEqual([mine, unit]);
        expect(sent[0]).toBe(mine);
        expect(boss.basicInfo.controlledBy).toBe('co-dm');
        expect(withoutDmIds([mine, unit], DMS)).toEqual([mine, unit]);
    });
});
