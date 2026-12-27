import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    swapInitiative,
    swapRefusal,
} from '@/systems/d20/rules/initiative/swap';
import { swapUsed } from '@/systems/d20/rules/initiative/swap-state';
import type { BattleParticipant } from '@/types/battle';

const alert = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'flag', flag: 'initiativeSwap' }],
} as never);

const member = (
    id: string,
    initiative: number,
    over: { alert?: boolean; side?: ParticipantSide } = {}
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side: over.side,
        abilities: over.alert ? [alert] : [],
    });

    return { ...p, abilities: { ...p.abilities, initiative } };
};

const table = () => [
    member('a', 20),
    member('b', 15, { alert: true }),
    member('c', 10),
    member('d', 5),
];

const input = (over: Partial<Parameters<typeof swapInitiative>[0]> = {}) => ({
    participants: table(),
    actorId: 'b',
    allyId: 'd',
    round: 1,
    turnIndex: 0,
    rules: DEFAULT_RULES,
    ...over,
});

const spent = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    actionFlags: { ...p.actionFlags, hasUsedAction: true },
});

describe('swapInitiative', () => {
    it('refuses without the flag (notAllowed)', () => {
        expect(swapRefusal(input({ actorId: 'c' }))).toBe('notAllowed');
    });

    it('refuses an enemy, oneself or a missing ally (notAlly)', () => {
        const participants = table();

        participants[3] = member('d', 5, { side: ParticipantSide.ENEMY });

        expect(swapRefusal(input({ participants }))).toBe('notAlly');
        expect(swapRefusal(input({ allyId: 'b' }))).toBe('notAlly');
        expect(swapRefusal(input({ allyId: 'zzz' }))).toBe('notAlly');
    });

    it('refuses after round 1 (round)', () => {
        expect(swapRefusal(input({ round: 2 }))).toBe('round');
    });

    it('refuses when either side already took its turn or spent the current one (acted)', () => {
        expect(swapRefusal(input({ turnIndex: 2 }))).toBe('acted');
        expect(swapRefusal(input({ turnIndex: 3 }))).toBe('acted');

        const participants = table();

        participants[0] = spent(participants[0]);
        participants[1] = member('b', 15, { alert: true });

        expect(
            swapRefusal(input({ participants, actorId: 'b', turnIndex: 0 }))
        ).toBeNull();

        const mine = table();

        mine[1] = spent(mine[1]);

        expect(swapRefusal(input({ participants: mine, turnIndex: 1 }))).toBe(
            'acted'
        );

        const moved = table();

        moved[1] = {
            ...moved[1],
            battleData: { ...moved[1].battleData, movementUsed: 5 },
        };

        expect(swapRefusal(input({ participants: moved, turnIndex: 1 }))).toBe(
            'acted'
        );
    });

    it('refuses an incapacitated side (incapacitated)', () => {
        const participants = table();

        participants[3] = { ...participants[3], combatStats: { ...participants[3].combatStats, currentHp: 0, status: 'dead' as never } };

        expect(swapRefusal(input({ participants }))).toBe('incapacitated');
    });

    it('swaps positions and initiative values and marks the actor used', () => {
        const out = swapInitiative(input());

        expect(out.ok).toBe(true);

        if (!out.ok) return;

        expect(out.order).toEqual(['a', 'd', 'c', 'b']);
        expect(out.participants.map((p) => p.abilities.initiative)).toEqual([
            20, 15, 10, 5,
        ]);
        expect(swapUsed(out.participants[3])).toBe(true);
        expect(swapUsed(out.participants[1])).toBe(false);
    });

    it('the current participant that has not spent anything can swap with a later slot', () => {
        const out = swapInitiative(
            input({ actorId: 'a', allyId: 'c', turnIndex: 0, participants: [member('a', 20, { alert: true }), member('b', 15), member('c', 10), member('d', 5)] })
        );

        expect(out.ok && out.order).toEqual(['c', 'b', 'a', 'd']);
    });

    it('a second swap is refused (used)', () => {
        const first = swapInitiative(input());

        if (!first.ok) throw new Error('first swap');

        expect(
            swapRefusal(
                input({
                    participants: first.participants,
                    actorId: 'b',
                    allyId: 'c',
                })
            )
        ).toBe('used');
    });
});
