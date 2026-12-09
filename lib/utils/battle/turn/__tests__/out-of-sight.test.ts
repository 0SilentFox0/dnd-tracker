import { describe, expect, it } from 'vitest';

import { finishTurnEffects } from '../end-turn-cleanup';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { byId, placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const panicked = makeEffect('panic', {
    type: 'condition',
    duration: 10,
    effects: [{ type: 'frightened', value: 1 }],
    endsOn: ['outOfSight'],
    endsMinFeet: 60,
    source: { participantId: 'src', name: 'src' },
});

const flee = makeEffect('flee', {
    duration: 10,
    linkedTo: 'panic',
    source: { participantId: 'src', name: 'src' },
});

const scene = (bearerX: number): BattleParticipant[] => {
    const b = placed('bearer', {
        side: ParticipantSide.ALLY,
        at: { x: bearerX, y: 0 },
    });

    return [
        {
            ...b,
            battleData: { ...b.battleData, activeEffects: [panicked, flee] },
        },
        placed('src', { at: { x: 0, y: 0 } }),
    ];
};

const fog = (key: string): BattleMapConfig =>
    testMap(30, 30, { terrain: { [key]: { kind: 'hazard', obscured: true } } });

const finish = (ps: BattleParticipant[], map: BattleMapConfig) =>
    finishTurnEffects(byId(ps, 'bearer'), {
        participants: ps,
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        round: 2,
        map,
    });

const ids = (r: ReturnType<typeof finish>) =>
    r.participant.battleData.activeEffects.map((e) => e.id);

describe('endsOn outOfSight', () => {
    it('far and out of sight: the state ends with its linked grant', () => {
        const r = finish(scene(13), fog('0:0'));

        expect(ids(r)).toEqual([]);
        expect(r.messages).toHaveLength(1);
    });

    it('far but in sight: the state stays', () => {
        expect(ids(finish(scene(13), testMap(30, 30)))).toEqual(['panic', 'flee']);
    });

    it('out of sight but closer than the minimum: the state stays', () => {
        expect(ids(finish(scene(5), fog('0:0')))).toEqual(['panic', 'flee']);
    });
});
