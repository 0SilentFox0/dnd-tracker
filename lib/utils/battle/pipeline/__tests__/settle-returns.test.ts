import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    byId,
    placed,
    testMap,
} from '@/lib/utils/battle/__tests__/fixtures/placed';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { isOffMap } from '@/lib/utils/battle/participant/presence/off-map';
import {
    dropOrphanedEngulf,
    settleReturns,
} from '@/lib/utils/battle/participant/presence/settle-returns';
import { processTurnStart as processStartOfTurn } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const map = testMap(10);

const withMarker = (
    p: BattleParticipant,
    offMap: NonNullable<ActiveEffect['offMap']>,
    over: Partial<ActiveEffect> = {}
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [makeEffect('away', { offMap, ...over })],
    },
});

const cleared = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, activeEffects: [] },
});

describe('settleReturns', () => {
    it('returns to the stored cell when it is free', () => {
        const a = withMarker(placed('a', { at: { x: 2, y: 2 } }), {
            mode: 'banish',
        });

        const { participants, messages } = settleReturns(
            [a],
            [cleared(a)],
            map,
            5
        );

        expect(byId(participants, 'a').battleData.position).toEqual({
            x: 2,
            y: 2,
        });
        expect(messages).toHaveLength(1);
    });

    it('never overlaps: an occupied origin gives the nearest free cell', () => {
        const a = withMarker(placed('a', { at: { x: 2, y: 2 } }), {
            mode: 'banish',
        });

        const squatter = placed('b', { at: { x: 2, y: 2 } });

        const { participants } = settleReturns(
            [a, squatter],
            [cleared(a), squatter],
            map,
            5
        );

        const pos = byId(participants, 'a').battleData.position!;

        expect(cellKey(pos)).not.toBe(cellKey({ x: 2, y: 2 }));
        expect(Math.max(Math.abs(pos.x - 2), Math.abs(pos.y - 2))).toBe(1);
    });

    it('a fully packed neighbourhood still finds a free cell up to the bounds', () => {
        const a = withMarker(placed('a', { at: { x: 0, y: 0 } }), {
            mode: 'banish',
        });

        const crowd = [
            placed('c1', { at: { x: 0, y: 0 } }),
            placed('c2', { at: { x: 1, y: 0 } }),
            placed('c3', { at: { x: 0, y: 1 } }),
            placed('c4', { at: { x: 1, y: 1 } }),
        ];

        const { participants } = settleReturns(
            [a, ...crowd],
            [cleared(a), ...crowd],
            map,
            5
        );

        const pos = byId(participants, 'a').battleData.position!;

        expect(
            crowd.some((c) => cellKey(c.battleData.position!) === cellKey(pos))
        ).toBe(false);
    });

    it('a regurgitated creature lands within the configured reach of the host', () => {
        const host = placed('h', { at: { x: 5, y: 5 } });

        const swallowed = withMarker(placed('s', { at: { x: 1, y: 1 } }), {
            mode: 'engulfed',
            hostId: 'h',
            regurgitate: { damage: 30, dc: 14, feet: 10 },
        });

        const { participants } = settleReturns(
            [host, swallowed],
            [host, cleared(swallowed)],
            map,
            5
        );

        const pos = byId(participants, 's').battleData.position!;

        expect(
            Math.max(Math.abs(pos.x - 5), Math.abs(pos.y - 5))
        ).toBeLessThanOrEqual(2);
        expect(cellKey(pos)).not.toBe(cellKey({ x: 5, y: 5 }));
    });

    it('host dies while engulfing: the swallowed creature lands next to the host, not at its stale origin', () => {
        const host = placed('h', { at: { x: 7, y: 7 } });

        const swallowed = withMarker(placed('s', { at: { x: 1, y: 1 } }), {
            mode: 'engulfed',
            hostId: 'h',
        });

        const dead: BattleParticipant = {
            ...host,
            combatStats: {
                ...host.combatStats,
                currentHp: 0,
                status: CombatStatus.DEAD,
            },
        };

        const after = dropOrphanedEngulf([dead, swallowed]);

        expect(isOffMap(byId(after, 's'))).toBe(false);

        const { participants } = settleReturns(
            [host, swallowed],
            after,
            map,
            5
        );

        const pos = byId(participants, 's').battleData.position!;

        expect(
            Math.max(Math.abs(pos.x - 7), Math.abs(pos.y - 7))
        ).toBeLessThanOrEqual(1);
    });

    it('a host that vanished in the same action still releases its prey next to where it stood', () => {
        const host = placed('h', { at: { x: 7, y: 7 } });

        const swallowed = withMarker(placed('s', { at: { x: 1, y: 1 } }), {
            mode: 'engulfed',
            hostId: 'h',
        });

        const dismissed: BattleParticipant = {
            ...host,
            battleData: { ...host.battleData, position: undefined },
        };

        const { participants } = settleReturns(
            [host, swallowed],
            [dismissed, cleared(swallowed)],
            map,
            5
        );

        const pos = byId(participants, 's').battleData.position!;

        expect(
            Math.max(Math.abs(pos.x - 7), Math.abs(pos.y - 7))
        ).toBeLessThanOrEqual(1);
    });

    it('host that leaves the map releases the swallowed creature too', () => {
        const host = withMarker(placed('h', { at: { x: 5, y: 5 } }), {
            mode: 'banish',
        });

        const swallowed = withMarker(placed('s', { at: { x: 1, y: 1 } }), {
            mode: 'engulfed',
            hostId: 'h',
        });

        const after = dropOrphanedEngulf([host, swallowed]);

        expect(isOffMap(byId(after, 's'))).toBe(false);
    });

    it('a living on-map host keeps its prey swallowed', () => {
        const host = placed('h', { at: { x: 5, y: 5 } });

        const swallowed = withMarker(placed('s', { at: { x: 1, y: 1 } }), {
            mode: 'engulfed',
            hostId: 'h',
        });

        const ps = [host, swallowed];

        expect(dropOrphanedEngulf(ps)).toBe(ps);
    });
});

describe('banish at turn start', () => {
    const start = (p: BattleParticipant) =>
        processStartOfTurn(p, 2, [p], undefined, map, DEFAULT_RULES);

    it('skips the turn while the banish lasts', () => {
        const a = withMarker(
            placed('a', { at: { x: 1, y: 1 } }),
            { mode: 'banish' },
            { duration: 3, countdownAtTurnStart: true }
        );

        expect(start(a).skipTurn).toBe(true);
    });

    it('an effect expiring at its own turn start returns first: the turn is taken normally', () => {
        const a = withMarker(
            placed('a', { at: { x: 1, y: 1 } }),
            { mode: 'banish' },
            { duration: 1, countdownAtTurnStart: true }
        );

        const out = start(a);

        expect(out.skipTurn).toBeUndefined();
        expect(isOffMap(out.participant)).toBe(false);
    });

    it('ethereal takes its turn normally', () => {
        const a = withMarker(
            placed('a', { at: { x: 1, y: 1 } }),
            { mode: 'ethereal' },
            { duration: 3, countdownAtTurnStart: true }
        );

        expect(start(a).skipTurn).toBeUndefined();
    });
});
