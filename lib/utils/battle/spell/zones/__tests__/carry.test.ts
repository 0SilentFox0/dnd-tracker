import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    carryParticipants,
    tagCarried,
} from '@/lib/utils/battle/spell/zones/carry';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 20,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const effect = (extra: Partial<ActiveEffect> = {}): ActiveEffect => ({
    id: 'e',
    name: 'Restrained',
    type: 'condition',
    duration: 3,
    appliedAt: { round: 1, timestamp: new Date(0) },
    effects: [],
    ...extra,
});

const at = (id: string, x: number, effects: ActiveEffect[]): BattleParticipant => {
    const p = makeParticipant({ id });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            position: { x, y: 5 },
            activeEffects: effects,
        },
    };
};

const posOf = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)?.battleData.position;

describe('zone carry', () => {
    it('moves a bearer of the zone effect by the zone vector and leaves others', () => {
        const ps = [
            at('held', 5, [effect({ carriedByZone: 'z1' })]),
            at('free', 6, []),
        ];

        const next = carryParticipants(map, ps, 'z1', { x: 5, y: 5 }, { x: 8, y: 5 });

        expect(posOf(next, 'held')).toEqual({ x: 8, y: 5 });
        expect(posOf(next, 'free')).toEqual({ x: 6, y: 5 });
    });

    it('ignores effects of another zone', () => {
        const ps = [at('held', 5, [effect({ carriedByZone: 'z2' })])];

        const next = carryParticipants(map, ps, 'z1', { x: 5, y: 5 }, { x: 8, y: 5 });

        expect(posOf(next, 'held')).toEqual({ x: 5, y: 5 });
    });

    it('tags only the effects added by the fire', () => {
        const old = effect({ id: 'old' });

        const fresh = effect({ id: 'new' });

        const before = at('t', 5, [old]);

        const after = { ...before, battleData: { ...before.battleData, activeEffects: [old, fresh] } };

        const tagged = tagCarried([after], 't', [old], 'z1')[0].battleData.activeEffects;

        expect(tagged[0].carriedByZone).toBeUndefined();
        expect(tagged[1].carriedByZone).toBe('z1');
    });
});
