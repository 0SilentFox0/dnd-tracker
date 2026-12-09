import { describe, expect, it } from 'vitest';

import { rollEffectEnds, rollSaveEnds } from '../save-ends';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { byId, placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const WIN = () => 0.99;

const frightened = (saveEnds: ActiveEffect['saveEnds']) =>
    makeEffect('fear', {
        type: 'condition',
        effects: [{ type: 'frightened', value: 1 }],
        saveEnds,
        source: { participantId: 'src', name: 'src' },
    });

const scene = (e: ActiveEffect): BattleParticipant[] => {
    const bearer = placed('bearer', {
        side: ParticipantSide.ALLY,
        at: { x: 5, y: 0 },
    });

    return [
        {
            ...bearer,
            battleData: { ...bearer.battleData, activeEffects: [e] },
        },
        placed('src', { at: { x: 0, y: 0 } }),
    ];
};

const fog = (): BattleMapConfig =>
    testMap(10, 10, {
        terrain: { '0:0': { kind: 'hazard', obscured: true } },
    });

const turnEnd = (ps: BattleParticipant[], map?: BattleMapConfig) =>
    rollSaveEnds(byId(ps, 'bearer'), ps, DEFAULT_RULES, WIN, 3, map);

const left = (p: BattleParticipant) => p.battleData.activeEffects.length;

describe('saveEnds.when noSightOfSource', () => {
    const e = frightened({
        ability: 'wisdom',
        dc: 10,
        when: 'noSightOfSource',
    });

    it('no save is rolled while the bearer sees the source', () => {
        const r = turnEnd(scene(e), testMap());

        expect(r.results).toEqual([]);
        expect(left(r.participant)).toBe(1);
    });

    it('the save is rolled once the source is out of sight', () => {
        const r = turnEnd(scene(e), fog());

        expect(r.results).toHaveLength(1);
        expect(left(r.participant)).toBe(0);
    });

    it('without a map the save is rolled every turn end', () => {
        const r = turnEnd(scene(e));

        expect(r.results).toHaveLength(1);
    });

    it('an effect without `when` still rolls every turn end', () => {
        const plain = frightened({ ability: 'wisdom', dc: 10 });

        expect(left(turnEnd(scene(plain), testMap()).participant)).toBe(0);
    });
});

describe('saveEnds.by action', () => {
    const e = frightened({ ability: 'wisdom', dc: 10, by: 'action' });

    it('is skipped at turn end', () => {
        const r = turnEnd(scene(e), testMap());

        expect(r.results).toEqual([]);
        expect(left(r.participant)).toBe(1);
    });

    it('is rolled on demand', () => {
        const ps = scene(e);

        const r = rollEffectEnds(byId(ps, 'bearer'), 'fear', ps, DEFAULT_RULES, WIN, 3);

        expect(r.success).toBe(true);
        expect(left(r.participant)).toBe(0);
    });
});
