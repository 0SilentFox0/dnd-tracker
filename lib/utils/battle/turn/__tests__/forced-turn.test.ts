import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { ForcedActionKind } from '@/lib/utils/abilities/schema/kinds';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const scene = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active' as const,
    round: 1,
    turnIndex: 0,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const compel = (action: ForcedActionKind) =>
    resolved({
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'forcedAction', action, target: 'self' }],
    });

const hp = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)?.combatStats.currentHp;

describe('forced turns', () => {
    it('halt skips the turn and hands it to the next participant', () => {
        const a = placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

        const b = placed('b', {
            at: { x: 5, y: 5 },
            abilities: [compel('halt')],
        });

        const r = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [a, b],
            pending: [],
            scene,
            map: testMap(),
            rng: seq(0.5),
        });

        expect(r.scene.turnIndex).toBe(0);
        expect(
            r.participants.find((p) => p.basicInfo.id === 'b')?.battleData
                .forcedAction?.action
        ).toBe('halt');
        expect(r.actions.map((x) => eventTextOf(x)).join(' ')).toContain('b');
    });

    it('attackRandom hits only the target in reach', () => {
        const a = placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

        const b = placed('b', {
            at: { x: 5, y: 5 },
            abilities: [compel('attackRandom')],
        });

        const near = placed('near', {
            side: ParticipantSide.ALLY,
            at: { x: 6, y: 5 },
            hp: 1000,
        });

        const far = placed('far', {
            side: ParticipantSide.ALLY,
            at: { x: 5, y: 9 },
            hp: 1000,
        });

        const r = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [a, b, near, far],
            pending: [],
            scene,
            map: testMap(),
            rng: seq(0.5, 0.9, 0.5),
        });

        expect(hp(r.participants, 'far')).toBe(1000);
        expect(hp(r.participants, 'a')).toBe(200);
        expect(hp(r.participants, 'near')).toBeLessThan(1000);
    });

    it('attackRandom with nobody in reach logs noTarget and ends the turn', () => {
        const a = placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

        const b = placed('b', {
            at: { x: 5, y: 5 },
            abilities: [compel('attackRandom')],
        });

        const r = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [a, b],
            pending: [],
            scene,
            map: testMap(),
            rng: seq(0.5),
        });

        expect(r.scene.turnIndex).toBe(0);
        expect(hp(r.participants, 'a')).toBe(200);
        expect(r.actions.map((x) => eventTextOf(x)).join(' ')).toContain('b');
    });

    it('attackRandom with a ranged-only attacker logs noTarget and does not attack', () => {
        const a = placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 } });

        const b = placed('b', {
            at: { x: 5, y: 5 },
            abilities: [compel('attackRandom')],
            attacks: [
                {
                    id: 'bow',
                    name: 'Bow',
                    type: AttackType.RANGED,
                    attackBonus: 8,
                    damageDice: '2d6+6',
                    damageType: 'piercing',
                },
            ],
        });

        const r = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [a, b],
            pending: [],
            scene,
            map: testMap(),
            rng: seq(0.5),
        });

        expect(hp(r.participants, 'a')).toBe(200);
        expect(r.actions.map((x) => eventTextOf(x)).join(' ')).toContain('b');
    });
});
