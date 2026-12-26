import type { BattleWorld } from './battle-world';

import { readBattleScene } from '@/lib/server/battles/read/battle';
import {
    type NamedBattleMutationOptions,
    runBattleMutation,
} from '@/lib/server/battles/run-mutation';
import type {
    PipelineDeps,
    RunBattleMutationOptions,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';

const post = (body: unknown) =>
    new Request('http://x/api', { method: 'POST', body: JSON.stringify(body) });

/** Requests against a `battleWorld`, through the same code as the routes */
export function battleCalls(world: BattleWorld) {
    const { ids, params } = world;

    const send = (
        operation: NamedBattleMutationOptions['operation'],
        body: unknown = {},
        userId = ids.dm
    ) =>
        runBattleMutation(
            post(body),
            { params, operation },
            world.deps(userId)
        );

    async function run(...args: Parameters<typeof send>) {
        const res = await send(...args);

        const json = await res.json();

        if (res.status !== 200)
            throw new Error(`${args[0]}: ${res.status} ${JSON.stringify(json)}`);

        return json;
    }

    const attack = () =>
        run(
            'attack',
            {
                attackerId: 'hero-0',
                targetId: 'goblin-0',
                attackId: 'sword',
                d20Roll: 15,
                damageRolls: [8],
            },
            ids.player
        );

    const spell = (
        extra: { preview?: true; spellId?: string; pickedId?: string } = {}
    ) =>
        run(
            'spell',
            {
                casterId: 'hero-0',
                spellId: ids.spell,
                targetIds: ['goblin-0'],
                diceRolls: [4],
                ...extra,
            },
            ids.player
        );

    /** `count` turns that end with a miss: one log line and one history row each */
    async function misses(count: number) {
        for (let done = 0; done < count; ) {
            const { participants, scene } = await world.current();

            const me = participants[scene.turnIndex];

            const lane = (p: typeof me) => p.battleData.position?.y ?? 0;

            const foe = participants.find(
                (p) =>
                    p.basicInfo.side !== me.basicInfo.side &&
                    Math.abs(lane(p) - lane(me)) <= 1
            );

            if (!foe) {
                await run('next-turn');
                continue;
            }

            await run('attack', {
                attackerId: me.basicInfo.id,
                targetId: foe.basicInfo.id,
                attackId: 'sword',
                d20Roll: 2,
                damageRolls: [1],
                endTurn: true,
            });
            done++;
        }
    }

    async function get(
        userId = ids.player,
        etag?: string | null,
        over: Partial<PipelineDeps> = {}
    ) {
        const res = await readBattleScene(
            params,
            world.deps(userId, over),
            etag
        );

        return {
            status: res.status,
            etag: res.headers.get('ETag'),
            text: await res.text(),
        };
    }

    /** A mutation that has the campaign lock and keeps it until `release` */
    async function holdLock() {
        let release = () => {};

        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });

        let locked = () => {};

        const started = new Promise<void>((resolve) => {
            locked = resolve;
        });

        const mutate: RunBattleMutationOptions<unknown>['mutate'] = async (
            ctx
        ) => {
            locked();
            await gate;

            return {
                participants: ctx.participants,
                pending: ctx.pending,
                events: [],
            };
        };

        const mutation = runBattleMutation(
            post({}),
            { params, access: 'dm', mutate },
            world.deps(ids.dm)
        );

        await started;

        return {
            finish: async () => {
                release();

                return (await mutation).status;
            },
        };
    }

    return { send, run, attack, spell, misses, get, holdLock };
}
export type BattleCalls = ReturnType<typeof battleCalls>;
