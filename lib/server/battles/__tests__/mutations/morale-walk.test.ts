import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import '@/lib/server/systems/registry';
import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { AttackType } from '@/lib/constants/battle';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { MORALE } from '@/systems/morale/rules/participant-ext';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

const map = { cols: 10, rows: 5, background: null, opacity: 0.3 };

const standing = (
    p: BattleParticipant,
    morale: number,
    position: GridPoint
): BattleParticipant =>
    MORALE.with(
        {
            ...p,
            combatStats: { ...p.combatStats, speed: 30 },
            battleData: { ...p.battleData, position },
        },
        { value: morale }
    );

type Role = 'player' | 'dm';

function battle(
    morale: number,
    over: Partial<BattleParticipant['battleData']> = {}
) {
    const me = standing(hero, morale, { x: 4, y: 2 });

    const start = context({
        participants: [
            { ...me, battleData: { ...me.battleData, ...over } },
            standing(goblin, 0, { x: 9, y: 2 }),
        ],
    });

    const pipe = memoryPipeline({ ...start, meta: { ...start.meta, map } });

    const send = async (role: Role, operation: string, body: unknown = {}) => {
        const isDM = role === 'dm';

        const res = await runBattleMutation(
            new Request('http://x/api', {
                method: 'POST',
                body: JSON.stringify(body),
            }),
            { params: { id: 'c1', battleId: 'b1' }, operation },
            {
                ...pipe.deps,
                getUserId: async () => (isDM ? 'dm' : 'user-1'),
                loadBattle: async () => ({
                    ...pipe.state,
                    isDM,
                    isMember: true,
                }),
                recheckAccess: async () => ({ isMember: true, isDM }),
            }
        );

        return { status: res.status, text: await res.text() };
    };

    const act = async (...args: Parameters<typeof send>) => {
        const { status, text } = await send(...args);

        expect(status, `${args[1]}: ${text}`).toBe(200);
    };

    return { pipe, send, act };
}

type Step = [Role, Record<string, unknown>];

const WALK: Step = ['player', { participantId: 'hero', to: { x: 3, y: 2 } }];

const DRAG: Step = [
    'dm',
    { participantId: 'hero', to: { x: 3, y: 2 }, free: true },
];

const DRAG_OF_ANOTHER: Step = [
    'dm',
    { participantId: 'gob', to: { x: 8, y: 2 } },
];

const FLEEING = { forcedAction: { action: 'flee', sourceId: 'gob' } } as const;

const BOW = {
    id: 'bow',
    name: 'bow',
    type: AttackType.RANGED,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'piercing',
    range: '60 ft',
};

const checks = (events: { details: unknown }[]) =>
    events.filter((e) => JSON.stringify(e.details).includes('moraleLog.check'));

describe('the result of a morale check outlives a move', () => {
    it.each<[string, Step, Partial<BattleParticipant['battleData']>?]>([
        ['a walk of the player', WALK],
        ['a free move of the DM', DRAG],
        ['another token moved by the DM', DRAG_OF_ANOTHER],
        ['a forced move', WALK, FLEEING],
    ])(
        '%s: the extra turn comes at the end of the round',
        async (_n, [role, body], over) => {
            const { pipe, act } = battle(2, over);

            await act('player', 'morale-check', {
                participantId: 'hero',
                d10Roll: 10,
            });

            const checked = JSON.stringify(pipe.state.scene.sceneState);

            await act(role, 'move', body);

            expect(JSON.stringify(pipe.state.scene.sceneState)).toBe(checked);

            await act('player', 'next-turn');

            expect(checks(pipe.events)).toHaveLength(1);
            expect(pipe.state.scene).toMatchObject({ round: 1, turnIndex: 1 });

            await act('dm', 'next-turn');

            expect(pipe.state.scene).toMatchObject({ round: 1, turnIndex: 0 });
            expect(pipe.participant('hero')?.battleData.extraTurnActive).toBe(
                true
            );
        }
    );

    it.each<[string, Step]>([
        ['a free move of the DM', DRAG],
        ['another token moved by the DM', DRAG_OF_ANOTHER],
    ])('%s: the lost turn stays lost', async (_n, [role, body]) => {
        const { pipe, send, act } = battle(-3);

        await act('player', 'morale-check', {
            participantId: 'hero',
            d10Roll: 1,
        });
        await act(role, 'move', body);

        const refused = await send('player', 'move', {
            participantId: 'hero',
            to: { x: 5, y: 2 },
        });

        expect(refused.status).toBe(422);
        expect(refused.text).toContain('action_used');

        await act('player', 'next-turn');

        expect(checks(pipe.events)).toHaveLength(1);
        expect(pipe.participant('hero')?.actionFlags.hasUsedReaction).toBe(
            true
        );
    });

    it.each<[string, Step]>([
        ['the hero placed by the DM', DRAG],
        ['another token placed by the DM', DRAG_OF_ANOTHER],
    ])('%s: the attack asks for no second check', async (_n, [role, body]) => {
        const { act } = battle(0, { attacks: [BOW] });

        await act('player', 'morale-check', {
            participantId: 'hero',
            d10Roll: 5,
        });
        await act(role, 'move', body);
        await act('player', 'attack', {
            attackerId: 'hero',
            targetId: 'gob',
            attackId: 'bow',
            d20Roll: 15,
            damageRolls: [3],
        });
    });

    it('a panicking hero cannot walk even when a condition drives it away', async () => {
        const { pipe, send, act } = battle(-3, FLEEING);

        await act('player', 'morale-check', {
            participantId: 'hero',
            d10Roll: 1,
        });

        const checked = JSON.stringify(pipe.state.scene.sceneState);

        expect((await send(WALK[0], 'move', WALK[1])).status).toBe(422);
        expect(JSON.stringify(pipe.state.scene.sceneState)).toBe(checked);
    });
});
