import { describe, expect, it } from 'vitest';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { advanceTurn } from '@/lib/utils/battle/turn';
import { checkVictoryConditions as checkVictory } from '@/lib/utils/battle/turn/victory/victory';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const checkVictoryConditions = (
    order: BattleParticipant[],
    reserve: BattleParticipant[] = []
) => checkVictory(order, reserve, DEFAULT_RULES);

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const map = mazeMap({}, 10);

const mk = (
    id: string,
    side: ParticipantSide,
    data: Partial<BattleParticipant['battleData']> = {}
): BattleParticipant => {
    const b = createMockParticipant();

    return {
        ...b,
        basicInfo: { ...b.basicInfo, id, side },
        battleData: { ...b.battleData, ...data },
    };
};

const hero = (id: string, data = {}) => mk(id, ParticipantSide.ALLY, data);

const foe = (id: string, data = {}) => mk(id, ParticipantSide.ENEMY, data);

describe('maze: пропуск ходів', () => {
    it('сплячий і escaped пропускаються', () => {
        const order = [
            hero('h1'),
            foe('sleep', { dormant: true }),
            hero('gone', { escaped: true }),
            hero('h2'),
        ];

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: order,
            pending: [],
            scene,
            map,
        });

        expect(out.scene.turnIndex).toBe(3);
        expect(out.scene.round).toBe(1);
    });

    it('skipped sleeper and waking monster each leave a log line, escaped hero does not', () => {
        const order = [
            hero('h1'),
            foe('sleep', { dormant: true }),
            foe('wake', { mazeWakeRound: 5 }),
            hero('gone', { escaped: true }),
            hero('h2'),
        ];

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: order,
            pending: [],
            scene,
            map,
        });

        const keys = out.actions.map((a) => a.targets[0]?.participantId);

        expect(keys).toContain('sleep');
        expect(keys).toContain('wake');
        expect(keys).not.toContain('gone');
        expect(out.scene.turnIndex).toBe(4);
    });

    it('everybody who sits out a turn shares one entry per reason', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [
                hero('h1'),
                foe('s1', { dormant: true }),
                foe('wake', { mazeWakeRound: 5 }),
                foe('s2', { dormant: true }),
                hero('h2'),
            ],
            pending: [],
            scene,
            map,
        });

        const skips = out.actions.filter((a) => a.targets.length > 0);

        expect(
            skips.map((a) => a.targets.map((t) => t.participantId))
        ).toEqual([['s1', 's2'], ['wake']]);

        expect(skips[0].log).toEqual([
            textRef('battleLog.turn.skipAsleepMany', {
                names: [
                    ...skips[0].targets.map((t) => t.participantName),
                ].join(', '),
            }),
        ]);
    });

    it('отрута на сплячому не тикає', () => {
        const poison = makeEffect('poison', {
            type: 'debuff',
            duration: 3,
            dotDamage: { damagePerRound: 5, damageType: 'poison' },
        });

        const sleeper = foe('sleep', {
            dormant: true,
            activeEffects: [poison],
        });

        const hp = sleeper.combatStats.currentHp;

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero('h1'), sleeper, hero('h2')],
            pending: [],
            scene,
            map,
        });

        expect(
            out.participants.find((p) => p.basicInfo.id === 'sleep')
                ?.combatStats.currentHp
        ).toBe(hp);
    });

    it('прокинутий із mazeWakeRound 3 не ходить у раунді 2, ходить у 3', () => {
        const order = [hero('h'), foe('w', { mazeWakeRound: 3 })];

        const r2 = advanceTurn({
            rules: DEFAULT_RULES,
            participants: order,
            pending: [],
            scene: { ...scene, round: 2 },
            map,
        });

        expect(r2.scene).toMatchObject({ round: 3, turnIndex: 0 });

        const r3 = advanceTurn({
            rules: DEFAULT_RULES,
            participants: order,
            pending: [],
            scene: { ...scene, round: 3 },
            map,
        });

        expect(r3.scene.turnIndex).toBe(1);
    });

    it('усі поза грою, крім одного героя: ходить лише він', () => {
        const order = [
            foe('a', { dormant: true }),
            hero('h'),
            foe('b', { dormant: true }),
            hero('x', { escaped: true }),
        ];

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: order,
            pending: [],
            scene: { ...scene, turnIndex: 1 },
            map,
        });

        expect(out.scene).toMatchObject({ round: 2, turnIndex: 1 });
    });

    it('ніхто не ходить: раунд +1, без нескінченного циклу', () => {
        const order = [
            hero('h', { escaped: true }),
            foe('a', { dormant: true }),
        ];

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: order,
            pending: [],
            scene,
            map,
        });

        expect(out.scene.round).toBe(2);
        expect(out.scene.turnIndex).toBe(0);
    });
});

describe('maze: перемога', () => {
    const dead = (p: BattleParticipant): BattleParticipant => ({
        ...p,
        combatStats: { ...p.combatStats, status: CombatStatus.DEAD },
    });

    it('сплячий ворог живий: без перемоги', () => {
        const v = checkVictoryConditions([
            hero('h'),
            foe('s', { dormant: true }),
        ]);

        expect(v).toMatchObject({ isVictory: false, awaiting: null });
    });

    it('усі вороги мертві, сплячі теж: перемога', () => {
        const v = checkVictoryConditions([
            hero('h'),
            dead(foe('s', { dormant: true })),
        ]);

        expect(v.isVictory).toBe(true);
    });

    it('усі живі герої вибралися: очікування рішення ДМ', () => {
        const v = checkVictoryConditions([
            hero('h', { escaped: true }),
            dead(hero('d')),
            foe('s', { dormant: true }),
        ]);

        expect(v).toMatchObject({
            awaiting: 'victory',
            message: textRef('battleLog.victory.escaped'),
        });
    });

    it('є герой на полі: бій триває', () => {
        const v = checkVictoryConditions([
            hero('h', { escaped: true }),
            hero('p'),
            foe('s'),
        ]);

        expect(v.awaiting).toBeNull();
    });
});
