import { describe, expect, it, vi } from 'vitest';

import { type ActionContext } from '../run/handler-context';

import { CORE_ACTION_KEYS } from '@/systems/d20/rules/actions/keys';
import { CORE_ACTION_HANDLERS } from '@/systems/d20/rules/actions/run/handlers';
import type { BattleParticipant } from '@/types/battle';

const actor = {
    basicInfo: { id: 'a', name: 'Aria', side: 'ally' },
    battleData: { extraMovement: 2, activeEffects: [], position: { x: 0, y: 0 } },
    actionFlags: {},
} as unknown as BattleParticipant;

describe('CORE_ACTION_HANDLERS', () => {
    it('has one handler per core action key', () => {
        expect(Object.keys(CORE_ACTION_HANDLERS).sort()).toEqual(
            [...CORE_ACTION_KEYS].sort()
        );
    });

    it('ready marks the attack as readied for the round', () => {
        const done = vi.fn((_icon, next) => ({ participants: [next], messages: [] }));

        const ctx = { actor, spent: actor, round: 3, done } as unknown as ActionContext;

        CORE_ACTION_HANDLERS.ready(ctx, {
            action: 'ready',
            participantId: 'a',
        });

        const next = done.mock.calls[0][1] as BattleParticipant;

        expect(done.mock.calls[0][0]).toBe('⏳');
        expect(next.battleData.readied).toEqual({ kind: 'attack', round: 3 });
    });
});
