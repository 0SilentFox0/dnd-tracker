import { describe, expect, it, vi } from 'vitest';

import { memoryPipeline } from '@/lib/__tests__/helpers/pipeline-memory';
import {
    BattleStatus,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { battleChannelName, battleDmChannelName } from '@/lib/pusher/channels';
import { planResolveMutation } from '@/lib/server/battles/mutations/plan/plan-resolve-mutation';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import {
    type MutationResult,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import {
    type BattlePlan,
    EMPTY_PLAN_STATE,
    type PlanTrigger,
} from '@/types/battle-plan';

const PARAMS = { id: 'c1', battleId: 'b1' };

const SCENE = {
    id: 'b1',
    campaignId: 'c1',
    status: BattleStatus.ACTIVE,
    round: 1,
    turnIndex: 0,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const dead = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, currentHp: 0, status: CombatStatus.DEAD },
});

const trigger = (over: Partial<PlanTrigger> = {}): PlanTrigger => ({
    id: 't1',
    label: 'Backup',
    mode: 'auto',
    repeat: false,
    enabled: true,
    when: { type: 'aliveAtMost', side: 'enemy', count: 0 },
    conditions: [],
    actions: [{ type: 'revealReserve', participantIds: ['imp'] }],
    ...over,
});

const planOf = (...triggers: PlanTrigger[]): BattlePlan => ({
    triggers,
    state: { ...EMPTY_PLAN_STATE, fired: {}, pending: [] },
});

function setup(
    plan: BattlePlan,
    extra: Partial<BattleParticipant>[] = [],
    opts: {
        scene?: Partial<Omit<typeof SCENE, 'status'>> & {
            status?: BattleStatus;
        };
        reserve?: boolean;
    } = {}
) {
    const hero = placed('hero', {
        side: ParticipantSide.ALLY,
        at: { x: 1, y: 1 },
    });

    const gob = placed('gob', {
        side: ParticipantSide.ENEMY,
        at: { x: 5, y: 5 },
    });

    const imp = {
        ...placed('imp', { side: ParticipantSide.ENEMY }),
        battleData: { ...placed('imp').battleData, reserved: true },
    } as BattleParticipant;

    return memoryPipeline({
        scene: { ...SCENE, ...opts.scene },
        meta: {
            name: 'Battle',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: DEFAULT_RULES,
            critChoiceByDm: false,
            map: testMap(),
            createdAt: new Date(),
            plan,
        } as never,
        participants: [hero, gob, ...(extra as BattleParticipant[])],
        pending: opts.reserve === false ? [] : [imp],
    });
}

const killGob = (ctx: {
    participants: BattleParticipant[];
}): MutationResult => ({
    participants: ctx.participants.map((p) =>
        p.basicInfo.id === 'gob' ? dead(p) : p
    ),
    pending: [],
    events: [],
});

const run = (
    store: ReturnType<typeof setup>,
    mutate: (ctx: never) => MutationResult | Promise<MutationResult>,
    extra: Record<string, unknown> = {},
    deps = store.deps
) =>
    runGuardedBattleOperationCore(
        'dm',
        undefined,
        store.state.scene.version,
        { params: PARAMS, access: 'dm', mutate, ...extra } as never,
        deps
    );

const withPending = (m: (ctx: never) => MutationResult) => (ctx: never) => {
    const c = ctx as {
        pending: BattleParticipant[];
        participants: BattleParticipant[];
    };

    return { ...m(ctx), pending: c.pending };
};

describe('plan in the battle pipeline', () => {
    it('auto trigger on the last enemy death reveals the reserve and keeps the battle going', async () => {
        const store = setup(planOf(trigger()));

        await run(store, withPending(killGob as never));

        expect(store.state.scene.status).toBe(BattleStatus.ACTIVE);

        const imp = store.participant('imp');

        expect(imp).toBeDefined();
        expect(imp?.battleData.position).toBeDefined();
        expect(store.state.meta.plan?.state.fired).toEqual({ t1: 1 });
    });

    it('ask trigger keeps the battle active, holds the victory and blocks further actions', async () => {
        const store = setup(planOf(trigger({ mode: 'ask' })));

        const out = await run(store, withPending(killGob as never));

        expect(store.state.scene.status).toBe(BattleStatus.ACTIVE);
        expect(store.state.meta.plan?.state.pending).toHaveLength(1);
        expect(out.delta?.planState?.pending).toHaveLength(1);
        expect(out.delta?.scene.planHold).toBe(true);

        await expect(
            run(
                store,
                withPending((c) => ({
                    participants: (
                        c as never as { participants: BattleParticipant[] }
                    ).participants,
                    pending: [],
                    events: [],
                })) as never
            )
        ).rejects.toMatchObject({ code: 'awaiting_dm' });
    });

    it('dryRun leaves the plan and the log untouched', async () => {
        const store = setup(planOf(trigger()));

        const out = await run(store, withPending(killGob as never), {
            dryRun: () => true,
        });

        expect(out.preview).toBeDefined();
        expect(store.state.meta.plan?.state).toEqual(EMPTY_PLAN_STATE);
        expect(store.events).toHaveLength(0);
    });

    it('completing the battle clears unresolved pending items', async () => {
        const plan: BattlePlan = {
            triggers: [trigger({ mode: 'ask' })],
            state: {
                fired: { t1: 1 },
                pending: [
                    {
                        id: 'p1',
                        triggerId: 't1',
                        firedAt: { round: 1, seq: 1 },
                    },
                ],
            },
        };

        const store = setup(plan);

        await run(store, ((ctx: { participants: BattleParticipant[] }) => ({
            participants: ctx.participants,
            pending: [],
            events: [],
            scene: { status: BattleStatus.COMPLETED },
        })) as never);

        expect(store.state.meta.plan?.state.pending).toEqual([]);
        expect(store.state.meta.plan?.state.fired).toEqual({ t1: 1 });
    });

    it('sends the audio effect to planAudio after the battle is saved', async () => {
        const store = setup(
            planOf(
                trigger({
                    when: { type: 'dead', who: 'any' },
                    actions: [{ type: 'audio', trackId: 'tr1' }],
                })
            )
        );

        const planAudio = vi.fn(async () => {
            store.order.push('audio');
        });

        await run(
            store,
            withPending(killGob as never),
            {},
            {
                ...store.deps,
                planAudio,
            }
        );

        expect(planAudio).toHaveBeenCalledWith('c1', 'b1', {
            action: 'play',
            trackId: 'tr1',
        });
        expect(store.order).toEqual(['save', 'audio']);
    });

    it('a failing planAudio never fails the mutation', async () => {
        const store = setup(
            planOf(
                trigger({
                    when: { type: 'dead', who: 'any' },
                    actions: [{ type: 'audio', trackId: null }],
                })
            )
        );

        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

        await expect(
            run(
                store,
                withPending(killGob as never),
                {},
                {
                    ...store.deps,
                    planAudio: async () => {
                        throw new Error('boom');
                    },
                }
            )
        ).resolves.toBeDefined();

        await Promise.resolve();

        spy.mockRestore();
    });

    it('a trigger fired by a player mutation never reaches the player or the public channel', async () => {
        const store = setup(
            planOf(
                trigger({ mode: 'ask' }),
                trigger({
                    id: 't2',
                    label: 'Whisper',
                    actions: [
                        {
                            type: 'message',
                            text: 'SECRET-DM-TEXT',
                            audience: 'dm',
                        },
                    ],
                })
            )
        );

        store.state.isDM = false;

        const out = await runGuardedBattleOperationCore(
            'player',
            undefined,
            store.state.scene.version,
            {
                params: PARAMS,
                access: 'member',
                mutate: withPending(killGob as never),
            } as never,
            store.deps
        );

        expect(out.delta).not.toHaveProperty('plan');
        expect(out.delta?.log.some((e) => e.dmOnly)).toBe(false);
        expect(JSON.stringify(out.delta)).not.toContain('SECRET-DM-TEXT');

        const publicMessage = store.published.find(
            (m) => m.channel === battleChannelName('b1')
        );

        const dmMessage = store.published.find(
            (m) => m.channel === battleDmChannelName('b1')
        );

        const publicPayload = publicMessage?.payload as ClientBattleDelta;

        const dmPayload = dmMessage?.payload as ClientBattleDelta;

        expect(publicPayload).not.toHaveProperty('plan');
        expect(publicPayload.log.some((e) => e.dmOnly)).toBe(false);
        expect(JSON.stringify(publicPayload)).not.toContain('SECRET-DM-TEXT');
        expect(publicPayload.scene.planHold).toBe(true);

        expect(dmPayload.planState?.pending).toHaveLength(1);
        expect(dmPayload.log.some((e) => e.dmOnly)).toBe(true);
        expect(JSON.stringify(dmPayload)).toContain('SECRET-DM-TEXT');
    });

    it('start evaluates the plan from round 0: roundStart 1 and the first turnStart fire', async () => {
        const store = setup(
            planOf(
                trigger({
                    id: 'r1',
                    when: { type: 'roundStart', round: 1 },
                }),
                trigger({
                    id: 'first',
                    when: { type: 'turnStart', participantId: 'hero' },
                    actions: [{ type: 'weather', weather: 'rain' }],
                })
            ),
            [],
            { scene: { status: BattleStatus.PREPARED } }
        );

        await run(store, ((ctx: {
            participants: BattleParticipant[];
            pending: BattleParticipant[];
        }) => ({
            participants: ctx.participants,
            pending: ctx.pending,
            events: [],
            scene: { status: BattleStatus.ACTIVE, round: 1, turnIndex: 0 },
            history: { clear: true as const },
        })) as never);

        expect(store.state.meta.plan?.state.fired).toEqual({ r1: 1, first: 1 });
        expect(store.participant('imp')?.battleData.position).toBeDefined();
    });

    it('reset does not evaluate the plan', async () => {
        const store = setup(
            planOf(trigger({ when: { type: 'dead', who: 'any' } }))
        );

        await run(store, ((ctx: { participants: BattleParticipant[] }) => ({
            participants: ctx.participants.map((p) =>
                p.basicInfo.id === 'gob' ? dead(p) : p
            ),
            pending: [],
            events: [],
            scene: { status: BattleStatus.PREPARED },
            history: { clear: true as const },
        })) as never);

        expect(store.state.meta.plan?.state.fired).toEqual({});
    });

    it('plan-update with no triggers stores a null plan', async () => {
        const store = setup(planOf(trigger()));

        await run(
            store,
            ((ctx: {
                participants: BattleParticipant[];
                pending: BattleParticipant[];
            }) => ({
                participants: ctx.participants,
                pending: ctx.pending,
                events: [],
                scene: { plan: null },
            })) as never,
            { operation: 'plan-update' }
        );

        expect(store.state.meta.plan).toBeNull();
    });

    it('plan-resolve of the last pending item completes the battle held by the plan', async () => {
        const plan: BattlePlan = {
            triggers: [trigger({ mode: 'ask' })],
            state: {
                fired: { t1: 1 },
                pending: [
                    {
                        id: 'p1',
                        triggerId: 't1',
                        firedAt: { round: 1, seq: 1 },
                    },
                ],
            },
        };

        const store = setup(plan, [], { reserve: false });

        store.state.participants = store.state.participants.map((p) =>
            p.basicInfo.id === 'gob' ? dead(p) : p
        );

        await run(
            store,
            ((ctx: never) =>
                planResolveMutation(ctx, {
                    itemId: 'p1',
                    apply: 'none',
                })) as never,
            { operation: 'plan-resolve', allowWhileAwaitingDm: true }
        );

        expect(store.state.scene.status).toBe(BattleStatus.COMPLETED);
        expect(store.state.meta.plan?.state.pending).toEqual([]);
    });
});
