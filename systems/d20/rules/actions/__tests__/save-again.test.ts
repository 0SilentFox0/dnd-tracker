import { describe, expect, it, vi } from 'vitest';

import { validateCoreAction } from '../availability';
import { runCoreAction } from '../run';
import { coreActionSchema } from '../schema';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { ServerStrike } from '@/lib/utils/battle/actions/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const charmed = makeEffect('charm', {
    type: 'condition',
    effects: [{ type: 'charmed', value: 1 }],
    saveEnds: { ability: 'wisdom', dc: 10, by: 'action' },
    source: { participantId: 'src', name: 'src' },
});

const flag = makeEffect('flag', { linkedTo: 'charm' });

const dancer = (effects = [charmed, flag]): BattleParticipant => {
    const p = makeParticipant({ id: 'me', side: ParticipantSide.ENEMY });

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const run = (p: BattleParticipant, rng: () => number) =>
    runCoreAction({
        body: { action: 'saveAgain', participantId: 'me' },
        participants: [p],
        map: null,
        round: 1,
        rules: DEFAULT_RULES,
        rng,
        strike: vi.fn<ServerStrike>(),
        battleId: 'b',
    });

const me = (r: ReturnType<typeof run>) => r.participants[0];

describe('saveAgain', () => {
    it('is part of the action schema', () => {
        expect(
            coreActionSchema.safeParse({ action: 'saveAgain', participantId: 'me' })
                .success
        ).toBe(true);
    });

    it('is refused without an action-bound effect', () => {
        expect(
            validateCoreAction('saveAgain', dancer([]), [dancer([])], null, DEFAULT_RULES)
        ).not.toBeNull();
        expect(
            validateCoreAction('saveAgain', dancer(), [dancer()], null, DEFAULT_RULES)
        ).toBeNull();
    });

    it('a successful save ends the state and its linked parts, and spends the action', () => {
        const r = run(dancer(), () => 0.99);

        expect(me(r).battleData.activeEffects).toEqual([]);
        expect(me(r).actionFlags.hasUsedAction).toBe(true);
    });

    it('a failed save keeps everything but still spends the action', () => {
        const r = run(dancer(), () => 0);

        expect(me(r).battleData.activeEffects.map((e) => e.id)).toEqual([
            'charm',
            'flag',
        ]);
        expect(me(r).actionFlags.hasUsedAction).toBe(true);
    });
});
