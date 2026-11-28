import { describe, expect, it } from 'vitest';

import { applyPlanAction, type PlanCtx } from '../actions';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const reserved = (id: string): BattleParticipant => {
    const p = placed(id);

    return { ...p, battleData: { ...p.battleData, reserved: true } };
};

const ctx = (over: Partial<PlanCtx> = {}): PlanCtx => ({
    round: 2,
    turnIndex: 0,
    map: testMap(),
    rules: DEFAULT_RULES,
    rng: () => 0.5,
    seq: 1,
    newId: () => 'id',
    ...over,
});

const base = (over: Partial<MutationResult> = {}): MutationResult => ({
    participants: [placed('hero', { side: ParticipantSide.ALLY }), placed('gob')],
    pending: [reserved('a'), reserved('b')],
    events: [],
    ...over,
});

describe('applyPlanAction', () => {
    it('applies weather, motion and background to the scene map', () => {
        let out = applyPlanAction(base(), { type: 'weather', weather: 'rain' }, ctx());

        expect(out.result.scene?.map?.weather).toBe('rain');

        out = applyPlanAction(
            out.result,
            { type: 'background', url: 'https://x.test/a.png' },
            ctx()
        );
        expect(out.result.scene?.map?.background).toBe('https://x.test/a.png');
        expect(out.result.scene?.map?.weather).toBe('rain');

        out = applyPlanAction(out.result, { type: 'motion', motion: null }, ctx());
        expect(out.result.scene?.map?.motion).toBeUndefined();
    });

    it('skips map actions without a map (RF5)', () => {
        const out = applyPlanAction(
            base(),
            { type: 'weather', weather: 'rain' },
            ctx({ map: null })
        );

        expect(out.skipped).toBeDefined();
        expect(out.result.scene?.map).toBeUndefined();
        expect(out.result.events).toHaveLength(1);
        expect(out.result.events[0].details?.dmOnly).toBe(true);
    });

    it('paints terrain on free cells and skips when nothing is usable (RF3)', () => {
        const ok = applyPlanAction(
            base(),
            { type: 'terrain', cells: ['3:3', '03:3'], kind: 'wall' },
            ctx()
        );

        expect(ok.skipped).toBeUndefined();
        expect(ok.result.scene?.map?.terrain?.['3:3']?.kind).toBe('wall');

        const none = applyPlanAction(
            base(),
            { type: 'terrain', cells: ['99:99'], kind: 'wall' },
            ctx()
        );

        expect(none.skipped).toBeDefined();
    });

    it('reveals reserve, places at cells, skips missing ids (RF2)', () => {
        const out = applyPlanAction(
            base(),
            { type: 'revealReserve', participantIds: ['a', 'zzz'], cells: ['7:7'] },
            ctx()
        );

        const ids = out.result.participants.map((p) => p.basicInfo.id);

        expect(ids).toContain('a');
        expect(out.result.pending.map((p) => p.basicInfo.id)).toEqual(['b']);
        expect(out.skipped).toBeDefined();

        const a = out.result.participants.find((p) => p.basicInfo.id === 'a');

        expect(a?.battleData.position).toEqual({ x: 7, y: 7 });
    });

    it('audio becomes a side effect', () => {
        expect(
            applyPlanAction(base(), { type: 'audio', trackId: 't1' }, ctx()).effects
        ).toEqual({ audio: { action: 'play', trackId: 't1' } });
        expect(
            applyPlanAction(base(), { type: 'audio', trackId: null }, ctx()).effects
        ).toEqual({ audio: { action: 'stop' } });
    });

    it.each([
        ['dm', true],
        ['players', undefined],
        ['all', undefined],
    ] as const)('message for %s audience sets dmOnly=%s', (audience, dmOnly) => {
        const out = applyPlanAction(
            base(),
            { type: 'message', text: 'Hi', audience },
            ctx()
        );

        expect(out.result.events).toHaveLength(1);
        expect(out.result.events[0].details?.dmOnly).toBe(dmOnly);
    });
});
