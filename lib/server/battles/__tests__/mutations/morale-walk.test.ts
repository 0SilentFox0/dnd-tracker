import { describe, expect, it } from 'vitest';

import { context, goblin, hero } from './fixtures';

import '@/lib/server/systems/registry';
import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import { AttackType } from '@/lib/constants/battle';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { withCourage } from '@/lib/test/courage';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

const map = { cols: 10, rows: 5, background: null, opacity: 0.3 };

const rules = parseRules({ system: { key: 'homm' } });

const standing = (
    p: BattleParticipant,
    courage: number,
    position: GridPoint
): BattleParticipant =>
    withCourage(
        {
            ...p,
            combatStats: { ...p.combatStats, speed: 30 },
            battleData: {
                ...p.battleData,
                position,
                resolvedAbilities: mechanicAbilities(rules, 'heroes'),
            },
        },
        courage
    );

type Role = 'player' | 'dm';

async function battle(
    courage: number,
    over: Partial<BattleParticipant['battleData']> = {}
) {
    const me = standing(hero, courage, { x: 4, y: 2 });

    const start = context({
        participants: [
            { ...me, battleData: { ...me.battleData, ...over } },
            standing(goblin, 0, { x: 9, y: 2 }),
        ],
    });

    // the check opens at the start of a turn, so the battle reaches the hero's one
    const pipe = memoryPipeline({
        ...start,
        scene: { ...start.scene, turnIndex: 1 },
        meta: { ...start.meta, map, rules },
    });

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

    await act('dm', 'next-turn');

    const roll = (die: number) =>
        act('player', 'check-roll', {
            rolls: [
                {
                    participantId: 'hero',
                    checkId: openChecksOf(pipe.participant('hero')!)[0].id,
                    dice: [die],
                },
            ],
        });

    return { pipe, send, act, roll };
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

const BOW = {
    id: 'bow',
    name: 'bow',
    type: AttackType.RANGED,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'piercing',
    range: '60 ft',
};

describe('the result of a courage check outlives a move', () => {
    it.each<[string, Step, Partial<BattleParticipant['battleData']>?]>([
        ['a walk of the player', WALK],
        ['a free move of the DM', DRAG],
        ['another token moved by the DM', DRAG_OF_ANOTHER],
    ])(
        '%s: the extra turn comes at the end of the round',
        async (_n, [role, body]) => {
            const { pipe, act, roll } = await battle(2);

            await roll(10);

            const round = pipe.state.scene.round;

            await act(role, 'move', body);
            await act('player', 'next-turn');

            expect(openChecksOf(pipe.participant('hero')!)).toEqual([]);
            expect(pipe.state.scene).toMatchObject({ round, turnIndex: 1 });

            await act('dm', 'next-turn');

            expect(pipe.state.scene).toMatchObject({ round, turnIndex: 0 });
            expect(pipe.participant('hero')?.battleData.extraTurnActive).toBe(
                true
            );
            expect(openChecksOf(pipe.participant('hero')!)).toEqual([]);
        }
    );

    it.each<[string, Step]>([
        ['a free move of the DM', DRAG],
        ['another token moved by the DM', DRAG_OF_ANOTHER],
    ])('%s: the lost turn stays lost', async (_n, [role, body]) => {
        const { pipe, send, act, roll } = await battle(-3);

        await roll(1);
        // the lost turn passes by itself
        expect(pipe.state.scene.turnIndex).toBe(1);
        await act(role, 'move', body);

        const refused = await send('player', 'move', {
            participantId: 'hero',
            to: { x: 5, y: 2 },
        });

        expect(refused.status).toBe(403);
        expect(refused.text).toContain('battleMoveOwnTurn');
        expect(pipe.participant('hero')?.actionFlags.hasUsedReaction).toBe(
            true
        );
    });

    it.each<[string, Step]>([
        ['the hero placed by the DM', DRAG],
        ['another token placed by the DM', DRAG_OF_ANOTHER],
    ])('%s: the attack asks for no second check', async (_n, [role, body]) => {
        const { pipe, act, roll } = await battle(1, { attacks: [BOW] });

        await roll(1);
        await act(role, 'move', body);
        await act('player', 'attack', {
            attackerId: 'hero',
            targetId: 'gob',
            attackId: 'bow',
            d20Roll: 15,
            damageRolls: [3],
        });
        expect(openChecksOf(pipe.participant('hero')!)).toEqual([]);
    });
});
