import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import {
    creature,
    withData,
    world,
} from '@/lib/server/battles/mutations/check-roll/__tests__/world';
import { courageIn, withCourage } from '@/lib/test/courage';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { diffParticipants } from '@/lib/utils/battle/store/diff-participants';
import { restoreParticipantsAt } from '@/lib/utils/battle/store/history';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const rules = parseRules({ system: { key: 'homm' } });

const brave = (p: BattleParticipant, value: number) =>
    withCourage(
        withData(p, {
            resolvedAbilities: mechanicAbilities(rules, 'heroes'),
        }),
        value
    );

async function turnOfHero(value: number) {
    const w = world(
        [
            creature('goblin', { enemy: true }),
            brave(creature('hero', { player: 'u1' }), value),
        ],
        {},
        { rules }
    );

    // the fixture's own turn-start ability is replaced by the courage mechanics above
    expect((await w.send('next-turn')).status).toBe(200);

    return w;
}

describe('a courage check of the turn holds the battle', () => {
    it.each(['dm', 'u1'])(
        'refuses actions of %s until it is rolled',
        async (user) => {
            const w = await turnOfHero(-3);

            expect(openChecksOf(w.get('hero'))).toHaveLength(1);

            for (const [operation, body] of [
                ['next-turn', {}],
                ['move', { participantId: 'hero', to: { x: 1, y: 0 } }],
                [
                    'attack',
                    {
                        attackerId: 'hero',
                        targetId: 'goblin',
                        attackId: 'x',
                        d20Roll: 10,
                        damageRolls: [1],
                    },
                ],
            ] as const) {
                const res = await w.send(operation, body, user);

                expect(res).toMatchObject({
                    status: 422,
                    json: { code: 'check_pending' },
                });
            }
        }
    );

    it.each([
        ['initiative-reorder', { order: ['hero', 'goblin'] }],
        ['initiative-roll', {}],
        ['initiative-swap', { actorId: 'hero', allyId: 'goblin' }],
        [
            'initiative-swap-respond',
            { actorId: 'hero', allyId: 'goblin', accept: true },
        ],
    ] as const)(
        '%s cannot take the turn away from the open check',
        async (operation, body) => {
            const w = await turnOfHero(-3);

            const before = w.scene();

            expect(await w.send(operation, body, 'dm')).toMatchObject({
                status: 422,
                json: { code: 'check_pending' },
            });
            expect(w.scene()).toEqual(before);
            expect(openChecksOf(w.get('hero'))).toHaveLength(1);
        }
    );

    it('a failed panic check takes the turn and the reaction', async () => {
        const w = await turnOfHero(-3);

        const [check] = openChecksOf(w.get('hero'));

        await w.roll([['hero', check.id, [1]]], 'u1');

        expect(w.scene().turnIndex).toBe(0);
        expect(w.get('hero').actionFlags.hasUsedReaction).toBe(true);
    });

    it('a passed courage check gives an extra turn', async () => {
        const w = await turnOfHero(2);

        const [check] = openChecksOf(w.get('hero'));

        await w.roll([['hero', check.id, [9]]], 'u1');

        expect(w.scene().turnIndex).toBe(1);
        expect(w.get('hero').actionFlags.hasExtraTurn).toBe(true);
    });

    it('asks nothing again in the extra turn the check gave', async () => {
        const w = await turnOfHero(2);

        const [check] = openChecksOf(w.get('hero'));

        await w.roll([['hero', check.id, [9]]], 'u1');
        expect((await w.send('next-turn', {}, 'u1')).status).toBe(200);

        expect(w.get('hero').battleData.extraTurnActive).toBe(true);
        expect(openChecksOf(w.get('hero'))).toEqual([]);
    });

    it('asks nothing of a hero at zero', async () => {
        const w = await turnOfHero(0);

        expect(openChecksOf(w.get('hero'))).toEqual([]);
    });
});

describe('rollback of a changed scale', () => {
    it('returns the old number', () => {
        const place = { orderIndex: 0, isPending: false };

        const hero = withCourage(creature('hero', { player: 'u1' }), 1);

        const changed = withCourage(hero, 3);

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

        const before = [splitParticipant(hero, place)];

        const after = [splitParticipant(changed, place)];

        const restored = restoreParticipantsAt(
            [
                {
                    seq: 1,
                    state: buildSnapshotState(
                        scene,
                        before,
                        diffParticipants(before, after)
                    ),
                },
            ],
            { scene, participants: [changed], pending: [] } as never
        );

        expect(restored.participants.map(courageIn)).toEqual([1]);
    });
});
