import { describe, expect, it } from 'vitest';

import { detectEvents, eventMatches, type PlanFrame } from '../events';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleParticipant } from '@/types/battle';

function mk(
    id: string,
    side: ParticipantSide,
    hp = 100,
    extra: Partial<BattleParticipant['combatStats']> = {}
): BattleParticipant {
    const p = createMockParticipant();

    p.basicInfo.id = id;
    p.basicInfo.side = side;
    p.combatStats = {
        ...p.combatStats,
        maxHp: 100,
        currentHp: hp,
        ...extra,
    };

    return p;
}

const frame = (
    participants: BattleParticipant[],
    round = 1,
    turnIndex = 0
): PlanFrame => ({ participants, round, turnIndex });

const A = ParticipantSide.ALLY;

const E = ParticipantSide.ENEMY;

describe('detectEvents', () => {
    it('detects hp crossing and matches threshold only on crossing', () => {
        const before = frame([mk('e1', E, 60)]);

        const after = frame([mk('e1', E, 40)]);

        const ev = detectEvents(before, after);

        const when = {
            type: 'hpCrossBelow' as const,
            who: 'any' as const,
            percent: 50,
        };

        expect(eventMatches(when, ev, after)).toBe(true);

        const b2 = frame([mk('e1', E, 40)]);

        const a2 = frame([mk('e1', E, 30)]);

        expect(eventMatches(when, detectEvents(b2, a2), a2)).toBe(false);
    });

    it('ignores participants present only in after', () => {
        const ev = detectEvents(frame([]), frame([mk('n', E, 10)]));

        expect(ev.some((e) => e.type === 'hpCrossBelow')).toBe(false);
    });

    it('detects down and dead', () => {
        const before = frame([mk('a', A)]);

        const down = frame([
            mk('a', A, 0, { status: CombatStatus.UNCONSCIOUS }),
        ]);

        const dead = frame([mk('a', A, 0, { status: CombatStatus.DEAD })]);

        expect(detectEvents(before, down)).toContainEqual({
            type: 'down',
            participantId: 'a',
        });
        expect(detectEvents(before, down).some((e) => e.type === 'dead')).toBe(
            false
        );
        expect(detectEvents(before, dead)).toContainEqual({
            type: 'dead',
            participantId: 'a',
        });
        expect(
            eventMatches(
                { type: 'dead', who: { side: 'ally' } },
                detectEvents(before, dead),
                dead
            )
        ).toBe(true);
    });

    it('turnStart only for the final participant after advancing two', () => {
        const ps = [mk('a', A), mk('b', A), mk('c', E)];

        const ev = detectEvents(frame(ps, 1, 0), frame(ps, 1, 2));

        expect(ev.filter((e) => e.type === 'turnStart')).toEqual([
            { type: 'turnStart', participantId: 'c' },
        ]);
    });

    it('removing a participant before the current index is not a new turn', () => {
        const before = [mk('a', A), mk('b', A), mk('c', E)];

        const ev = detectEvents(frame(before, 1, 2), frame(before.slice(1), 1, 1));

        expect(ev.some((e) => e.type === 'turnStart')).toBe(false);
    });

    it('a start from round 0 emits roundStart 1 and the first turnStart', () => {
        const ps = [mk('a', A), mk('b', E)];

        const ev = detectEvents(frame([], 0, -1), frame(ps, 1, 0));

        expect(ev).toContainEqual({ type: 'roundStart', round: 1 });
        expect(ev).toContainEqual({ type: 'turnStart', participantId: 'a' });
    });

    it('no turnStart when nothing changed', () => {
        const ps = [mk('a', A)];

        expect(detectEvents(frame(ps), frame(ps))).toEqual([]);
    });

    it('round 2 to 4 gives roundStart 3 and 4', () => {
        const ps = [mk('a', A)];

        const ev = detectEvents(frame(ps, 2), frame(ps, 4));

        expect(ev.filter((e) => e.type === 'roundStart')).toEqual([
            { type: 'roundStart', round: 3 },
            { type: 'roundStart', round: 4 },
        ]);
        expect(ev.filter((e) => e.type === 'roundEnd')).toEqual([
            { type: 'roundEnd', round: 2 },
            { type: 'roundEnd', round: 3 },
        ]);
    });

    it('aliveCount uses originalSide and skips objects and extra slots', () => {
        const charmed = mk('c', A);

        charmed.battleData.charmReturn = { side: E } as never;

        const obj = mk('o', E);

        obj.battleData.object = {} as never;

        const slot = mk('s', E);

        slot.basicInfo.isExtraTurnSlot = true;

        const enemy = mk('e', E);

        const before = frame([charmed, obj, slot, enemy]);

        const after = frame([
            charmed,
            obj,
            slot,
            mk('e', E, 0, { status: CombatStatus.DEAD }),
        ]);

        const ev = detectEvents(before, after);

        expect(ev).toContainEqual({
            type: 'aliveCount',
            side: 'enemy',
            from: 2,
            to: 1,
        });
        expect(
            eventMatches(
                { type: 'aliveAtMost', side: 'enemy', count: 1 },
                ev,
                after
            )
        ).toBe(true);
        expect(
            eventMatches(
                { type: 'aliveAtMost', side: 'enemy', count: 0 },
                ev,
                after
            )
        ).toBe(false);
    });

    it('matches round and turn events', () => {
        const ps = [mk('a', A), mk('b', A)];

        const after = frame(ps, 2, 1);

        const ev = detectEvents(frame(ps, 1, 0), after);

        expect(eventMatches({ type: 'roundStart', round: 2 }, ev, after)).toBe(
            true
        );
        expect(eventMatches({ type: 'roundEnd', round: 1 }, ev, after)).toBe(
            true
        );
        expect(
            eventMatches({ type: 'turnStart', participantId: 'b' }, ev, after)
        ).toBe(true);
        expect(
            eventMatches({ type: 'turnStart', participantId: 'a' }, ev, after)
        ).toBe(false);
    });
});
