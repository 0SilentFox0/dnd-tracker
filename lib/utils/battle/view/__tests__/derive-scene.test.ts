import { describe, expect, it } from 'vitest';

import { deriveScene, deriveTurn } from '../derive-scene';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { canSeeExactStats } from '@/lib/utils/battle/view/redaction/visibility';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene } from '@/types/api';

const p = (
    id: string,
    controlledBy: string,
    side: ParticipantSide = ParticipantSide.ALLY
) => {
    const b = createMockParticipant();

    return { ...b, basicInfo: { ...b.basicInfo, id, controlledBy, side } };
};

const battle = (turnIndex: number) =>
    ({
        initiativeOrder: [
            p('gob', 'dm', ParticipantSide.ENEMY),
            p('h1', 'u1'),
            p('h2', 'u1'),
            p('other', 'u2'),
        ],
        currentTurnIndex: turnIndex,
        status: 'active',
        rules: DEFAULT_RULES,
    }) as unknown as BattleScene;

describe('deriveTurn', () => {
    it('гравець з двома героями: hero — поточний, якщо це мій, інакше мій, хто ходитиме найближче', () => {
        expect(deriveTurn(battle(2), 'u1', false, null)).toMatchObject({
            isMyTurn: true,
            hero: { basicInfo: { id: 'h2' } },
        });

        const waiting = deriveTurn(battle(0), 'u1', false, null);

        expect(waiting.isMyTurn).toBe(false);
        expect(waiting.hero?.basicInfo.id).toBe('h1');

        const later = deriveTurn(battle(3), 'u1', false, null);

        expect(later.hero?.basicInfo.id).toBe('h1');

        const order = [
            p('h1', 'u1'),
            p('gob', 'dm', ParticipantSide.ENEMY),
            p('h2', 'u1'),
        ];

        const nextUp = deriveTurn(
            {
                initiativeOrder: order,
                currentTurnIndex: 1,
                currentRound: 1,
                status: 'active',
            } as unknown as BattleScene,
            'u1',
            false,
            null
        );

        expect(nextUp.hero?.basicInfo.id).toBe('h2');
        expect(waiting.myParticipants.map((x) => x.basicInfo.id)).toEqual([
            'h1',
            'h2',
        ]);
    });

    it('DM: хід ворога — його; взяв керування гравцем — його', () => {
        expect(deriveTurn(battle(0), 'dm-user', true, null).isMyTurn).toBe(
            true
        );
        expect(deriveTurn(battle(3), 'dm-user', true, null)).toMatchObject({
            isMyTurn: false,
            hero: { basicInfo: { id: 'other' } },
        });
        expect(deriveTurn(battle(3), 'dm-user', true, 'other')).toMatchObject({
            isMyTurn: true,
            hero: { basicInfo: { id: 'other' } },
        });
    });
});

describe('deriveTurn — завершений бій', () => {
    it('після завершення нічий хід не активний', () => {
        const done = {
            ...battle(1),
            status: 'completed',
        } as unknown as BattleScene;

        expect(deriveTurn(done, 'u1', false, null).isMyTurn).toBe(false);
        expect(deriveTurn(done, 'dm-user', true, null).isMyTurn).toBe(false);
    });
});

describe('резерв і очікування рішення ДМ', () => {
    const dead = (id: string) => {
        const e = p(id, 'dm', ParticipantSide.ENEMY);

        return {
            ...e,
            combatStats: {
                ...e.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };
    };

    const imp = {
        ...p('imp', 'dm', ParticipantSide.ENEMY),
        battleData: { ...createMockParticipant().battleData, reserved: true },
    };

    const scene = (isDM: boolean, pendingSummons = [imp]) =>
        ({
            initiativeOrder: [p('h1', 'u1'), dead('gob')],
            currentTurnIndex: 0,
            currentRound: 1,
            status: 'active',
            isDM,
            pendingSummons,
            rules: DEFAULT_RULES,
        }) as unknown as BattleScene;

    it('DM бачить резерв і awaiting', () => {
        const out = deriveScene(scene(true), 'dm-user', null);

        expect(out.roster.reserve.map((x) => x.basicInfo.id)).toEqual(['imp']);
        expect(out.awaiting).toBe('victory');
    });

    it('гравець: резерв порожній, але awaiting відомий', () => {
        const out = deriveScene(scene(false), 'u1', null);

        expect(out.roster.reserve).toEqual([]);
        expect(out.awaiting).toBe('victory');
    });

    it('гравець із заглушкою резерву: awaiting як на сервері', () => {
        const stub = {
            basicInfo: { id: 'imp', side: ParticipantSide.ENEMY },
            battleData: { reserved: true },
        } as unknown as typeof imp;

        const out = deriveScene(scene(false, [stub]), 'u1', null);

        expect(out.awaiting).toBe('victory');
    });

    it('без резерву ворогів awaiting немає; завершений бій теж не awaiting', () => {
        expect(
            deriveScene(scene(true, []), 'dm-user', null).awaiting
        ).toBeNull();
        expect(
            deriveScene(
                {
                    ...scene(true),
                    status: 'completed',
                } as unknown as BattleScene,
                'dm-user',
                null
            ).awaiting
        ).toBeNull();
    });

    it('під час awaiting ні в кого немає свого ходу', () => {
        expect(deriveScene(scene(false), 'u1', null).turn.isMyTurn).toBe(false);
        expect(deriveScene(scene(true), 'dm-user', null).turn.isMyTurn).toBe(
            false
        );
        expect(deriveTurn(scene(false), 'u1', false, null).isMyTurn).toBe(true);
        expect(deriveTurn(scene(false), 'u1', false, null, true).isMyTurn).toBe(
            false
        );
    });
});

describe('deriveScene: playerView', () => {
    const dmHero = (id: string, side = ParticipantSide.ALLY) =>
        p(id, 'dm-user', side);

    const imp = {
        ...p('imp', 'dm', ParticipantSide.ENEMY),
        battleData: { ...createMockParticipant().battleData, reserved: true },
    };

    const scene = (turnIndex = 0) =>
        ({
            initiativeOrder: [
                dmHero('mine'),
                p('gob', 'dm', ParticipantSide.ENEMY),
            ],
            currentTurnIndex: turnIndex,
            currentRound: 1,
            status: 'active',
            isDM: true,
            pendingSummons: [imp],
            rules: DEFAULT_RULES,
        }) as unknown as BattleScene;

    it('DM + playerView: не DM, readOnly, без резерву, без свого ходу і героя', () => {
        const out = deriveScene(scene(0), 'dm-user', 'gob', {
            playerView: true,
        });

        expect(out.viewer).toMatchObject({
            userId: null,
            isDM: false,
            readOnly: true,
            canSeeEnemyHp: false,
        });
        expect(out.roster.reserve).toEqual([]);
        expect(out.turn.isMyTurn).toBe(false);
        expect(out.roster.hero).toBeNull();
        expect(out.roster.myParticipants).toEqual([]);
    });

    it('dmControlledId ігнорується', () => {
        const out = deriveScene(scene(1), 'dm-user', 'gob', {
            playerView: true,
        });

        expect(out.turn.isMyTurn).toBe(false);
        expect(out.roster.hero).toBeNull();
    });

    it('ворожі стати приховані як для гравця (canSeeExactStats)', () => {
        const { viewer, roster } = deriveScene(scene(), 'dm-user', null, {
            playerView: true,
        });

        expect(canSeeExactStats(roster.enemies[0]!, viewer)).toBe(false);
        expect(canSeeExactStats(roster.allies[0]!, viewer)).toBe(true);
    });

    it('без опції поведінка DM незмінна; без knowledge не падає', () => {
        const out = deriveScene(scene(0), 'dm-user', null);

        expect(out.viewer).toMatchObject({ isDM: true, readOnly: false });
        expect(out.turn.isMyTurn).toBe(true);
        expect(out.roster.reserve).toHaveLength(1);
    });
});

describe('deriveScene: planHold', () => {
    const fallen = (() => {
        const e = p('gob', 'dm', ParticipantSide.ENEMY);

        return {
            ...e,
            combatStats: {
                ...e.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };
    })();

    const held = (planHold?: boolean) =>
        ({
            initiativeOrder: [p('h1', 'u1'), fallen],
            currentTurnIndex: 0,
            currentRound: 1,
            status: 'active',
            isDM: false,
            pendingSummons: [],
            rules: DEFAULT_RULES,
            ...(planHold !== undefined && { planHold }),
        }) as unknown as BattleScene;

    it('a plan hold turns the last enemy death into awaiting victory', () => {
        expect(deriveScene(held(true), 'u1', null).awaiting).toBe('victory');
        expect(deriveScene(held(), 'u1', null).awaiting).toBeNull();
    });
});

describe('heroes of the DMs', () => {
    const turnOf = (
        over: Partial<BattleScene>,
        userId: string,
        isDM: boolean
    ) =>
        deriveScene(
            {
                ...battle(0),
                isDM,
                initiativeOrder: [p('npc', 'co-dm'), p('h1', 'u1')],
                ...over,
            } as BattleScene,
            userId,
            null
        ).turn.isMyTurn;

    it('any DM moves a hero of another DM', () => {
        expect(
            turnOf({ dmUserIds: ['dm-user', 'co-dm'] }, 'dm-user', true)
        ).toBe(true);
        expect(turnOf({}, 'co-dm', true)).toBe(true);
    });

    it("it is nobody's turn among the players", () => {
        const initiativeOrder = [p('npc', 'dm'), p('h1', 'u1')];

        expect(turnOf({ initiativeOrder }, 'u1', false)).toBe(false);
    });
});
