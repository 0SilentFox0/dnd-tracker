import { describe, expect, it } from 'vitest';

import { BattleStatus as S } from '@/lib/constants/battle';
import { type IntroInput, shouldPlayIntro } from '@/lib/utils/battle/intro';

const base: IntroInput = {
    prevStatus: S.PREPARED,
    status: S.ACTIVE,
    round: 1,
    actionCount: 0,
    seen: false,
    fxEnabled: true,
    reducedMotion: false,
};

describe('shouldPlayIntro', () => {
    it.each<[string, Partial<IntroInput>, boolean]>([
        ['PREPARED -> ACTIVE', {}, true],
        ['PREPARED -> ACTIVE in a later round', { round: 3 }, true],
        ['first load, round 1, no actions', { prevStatus: null }, true],
        [
            'first load with log entries',
            { prevStatus: null, actionCount: 4 },
            false,
        ],
        ['first load in round 2', { prevStatus: null, round: 2 }, false],
        ['seen in this tab', { seen: true }, false],
        ['FX off', { fxEnabled: false }, false],
        ['reduced motion', { reducedMotion: true }, false],
        ['COMPLETED', { status: S.COMPLETED }, false],
        ['PREPARED stays PREPARED', { status: S.PREPARED }, false],
        ['ACTIVE -> ACTIVE', { prevStatus: S.ACTIVE }, false],
    ])('%s', (_, over, expected) =>
        expect(shouldPlayIntro({ ...base, ...over })).toBe(expected)
    );
});
