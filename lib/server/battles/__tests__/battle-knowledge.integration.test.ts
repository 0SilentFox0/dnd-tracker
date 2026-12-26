import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { battleWorld } from './support/battle-world';

import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import {
    loadAllEvents,
    loadKnowledgeEvents,
} from '@/lib/utils/battle/store/history';
import {
    KNOWLEDGE_EVENT_TYPES,
    summarizeKnowledge,
} from '@/lib/utils/battle/view/redaction/knowledge';
import { toInputJson } from '@/lib/utils/common/records/json';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('./support/query-counter')
);

const world = battleWorld('knowledge');

const { ids } = world;

const ATTACKS = 120;

const step = (side: 'attacker' | 'target', label: string) => ({
    side,
    kind: 'resistance',
    label,
    value: 3,
});

/** A long fight: attacks on two goblins with a critical and a miss among them, a spell, a turn's end */
const events = () =>
    Array.from({ length: ATTACKS }, (_, i) => {
        const target = `goblin-${i % 2}`;

        const plain = i % 7 !== 3;

        const type = i % 10 === 9 ? 'spell' : 'attack';

        return {
            battleId: ids.battle,
            seq: i + 1,
            round: 1 + Math.floor(i / 10),
            type,
            actorId: 'hero-0',
            targets: toInputJson([
                { participantId: target, participantName: target },
            ]),
            details: toInputJson({
                actorName: 'Герой',
                actorSide: 'ally',
                log: [{ key: 'battleLog.x', params: { text: 'y'.repeat(200) } }],
                actionDetails: {
                    ...(type === 'attack' && {
                        totalAttackValue: 8 + (i % 12),
                        isHit: 8 + (i % 12) >= 14,
                        isCritical: !plain,
                        isCriticalFail: false,
                    }),
                    damageSteps: {
                        [target]: [
                            step('attacker', `Rage ${i}`),
                            ...(i % 5 === 0
                                ? [step('target', 'Thick hide')]
                                : []),
                        ],
                    },
                },
            }),
            resultText: '',
        };
    });

describe.skipIf(!isLocalDevDatabaseEnv())(
    'what a long battle tells of a target',
    () => {
        beforeAll(async () => {
            await world.setup();
            await world.restart();
            await prisma.battleEvent.createMany({ data: events() });
        });

        afterAll(async () => {
            await world.cleanup();
            await prisma.$disconnect();
        });

        const whole = async () =>
            summarizeKnowledge(
                (await loadAllEvents(prisma, ids.battle)).map((e, i) => ({
                    ...e,
                    // `loadAllEvents` reads no targets: every event of `events()` has one
                    targets: [
                        {
                            participantId: `goblin-${(e.actionIndex - 1) % 2}`,
                            participantName: `${i}`,
                        },
                    ],
                }))
            );

        const read = async () =>
            summarizeKnowledge(
                await loadKnowledgeEvents(prisma, ids.battle)
            );

        it('the same as from the whole history, and each event is read once', async () => {
            expect(KNOWLEDGE_EVENT_TYPES).toContain('spell');

            const expected = await whole();

            const cold = await countQueries(read);

            expect(cold.value).toEqual(expected);
            expect(cold.value['goblin-0'].traits).toHaveLength(1);
            expect(cold.bytes).toBeLessThan(40_000);

            const warm = await countQueries(read);

            expect(warm.value).toEqual(expected);
            expect(warm.bytes).toBeLessThan(8_000);
        });

        it('a cancelled event is forgotten', async () => {
            await read();
            await prisma.battleEvent.updateMany({
                where: { battleId: ids.battle, seq: { gt: 4 } },
                data: { cancelledAt: new Date() },
            });

            expect(await read()).toEqual(await whole());
        });
    }
);
