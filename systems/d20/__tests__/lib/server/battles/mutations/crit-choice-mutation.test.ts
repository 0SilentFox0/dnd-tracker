import { describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { AttackType, BattleStatus } from '@/lib/constants/battle';
import { textOf } from '@/lib/i18n/test/text';
import { critChoiceSchema } from '@/lib/schemas';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import {
    context,
    goblin as baseGoblin,
    hero as baseHero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { completeMutation } from '@/lib/server/battles/mutations/complete/complete-mutation';
import { resetMutation } from '@/lib/server/battles/mutations/reset/reset-mutation';
import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { critNameRef } from '@/lib/utils/battle/attack/crit/critical';
import { critPendingOf } from '@/lib/utils/battle/crit-choice/pending';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import type {
    BattleMutationContext,
    PipelineDeps,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { PendingChoice } from '@/lib/utils/battle/store';
import { diffParticipants } from '@/lib/utils/battle/store';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { critEffectsFor } from '@/systems/d20/rules/crit/catalog';
import { createCritChoiceMutation } from '@/systems/d20/server/battle/crit-choice-mutation';

const hero = {
    ...baseHero,
    battleData: {
        ...baseHero.battleData,
        attacks: [
            {
                id: 'sword',
                name: 'Меч',
                type: AttackType.MELEE,
                attackBonus: 5,
                damageDice: '1d8',
                damageType: 'slashing',
            },
        ],
    },
};

const goblin = {
    ...baseGoblin,
    combatStats: { ...baseGoblin.combatStats, maxHp: 100, currentHp: 100 },
};

const deps = {
    loadPool: async () => ({ units: [], races: [] }),
    loadSpells: async () => [],
    loadSpell: async () => null,
};

const attack = serverAttackMutation(deps);

const dmOnly =
    (
        mutation: ReturnType<typeof createCritChoiceMutation>
    ): ReturnType<typeof createCritChoiceMutation> =>
    (c, b) =>
        mutation({ ...c, isDM: true }, b);

const critChoice = dmOnly(
    createCritChoiceMutation({
        attack,
        spell: serverSpellMutation(deps),
    })
);

const body = (over: Record<string, unknown> = {}) =>
    attackBodySchema.parse({
        attackerId: 'hero',
        targetId: 'gob',
        attackId: 'sword',
        d20Roll: 20,
        damageRolls: [4],
        ...over,
    });

const on = () => {
    const c = context({
        participants: [hero, goblin],
        isDM: true,
        userId: 'dm',
    });

    return { ...c, meta: { ...c.meta, critChoiceByDm: true } };
};

async function pendingCtx(
    over: Record<string, unknown> = {}
): Promise<{ ctx: BattleMutationContext; pending: PendingChoice }> {
    const c = on();

    const out = await attack(c, body(over));

    const pending = out.scene?.pendingChoice as PendingChoice;

    return {
        ctx: { ...c, scene: { ...c.scene, pendingChoice: pending } },
        pending,
    };
}

const KEY = 'attack:hero:gob:0';

const effect = critEffectsFor('attack', 'success')[0];

describe('crit-choice mutation', () => {
    it('повний вибір: ефект застосовано, pending очищено, подія є', async () => {
        const { ctx } = await pendingCtx();

        const out = await critChoice(ctx, { choices: { [KEY]: effect.id } });

        expect(out.scene?.pendingChoice).toBeNull();
        expect(out.events).toHaveLength(1);
        expect(eventTextOf(out.events[0])).toContain(
            textOf(critNameRef(effect))
        );
    });

    it('«random» для всіх дорівнює resume без вибору за тим самим seed', async () => {
        const { ctx, pending } = await pendingCtx();

        const viaRoute = await critChoice(ctx, {
            choices: { [KEY]: 'random' },
        });

        const direct = await attack(on(), body(), {
            seed: (pending.hidden as { seed: number }).seed,
            choices: {},
        });

        expect(eventTextOf(viaRoute.events[0])).toBe(
            eventTextOf(direct.events[0])
        );
        expect(
            viaRoute.participants.map((p) => p.combatStats.currentHp)
        ).toEqual(direct.participants.map((p) => p.combatStats.currentHp));
    });

    it('помилки: немає pending, частковий вибір, чужий ключ, неіснуючий id', async () => {
        await expect(critChoice(on(), { choices: {} })).rejects.toMatchObject({
            code: 'action_rejected',
            message: API_ERRORS.CRIT_CHOICE_NONE,
        });

        const { ctx } = await pendingCtx();

        await expect(critChoice(ctx, { choices: {} })).rejects.toMatchObject({
            code: 'action_rejected',
        });
        await expect(
            critChoice(ctx, {
                choices: { [KEY]: effect.id, 'attack:x:y:0': 'random' },
            })
        ).rejects.toMatchObject({ code: 'action_rejected' });
        await expect(
            critChoice(ctx, { choices: { 'attack:x:y:0': 'random' } })
        ).rejects.toMatchObject({ code: 'action_rejected' });
        await expect(
            critChoice(ctx, { choices: { [KEY]: 9999 } })
        ).rejects.toMatchObject({ code: 'action_rejected' });
    });

    it('вимкнений у правилах ефект: випадковий його обходить, явний вибір відхилено', async () => {
        const all = critEffectsFor('attack', 'success');

        const rules = {
            ...DEFAULT_RULES,
            criticals: {
                ...DEFAULT_RULES.criticals,
                disabledSuccess: all
                    .filter((e) => e.id !== all[1].id)
                    .map((e) => String(e.id)),
            },
        };

        const c = on();

        const withRules = { ...c, meta: { ...c.meta, rules } };

        const out = await attack(withRules, body());

        const pending = out.scene?.pendingChoice as PendingChoice;

        const ctx = {
            ...withRules,
            scene: { ...withRules.scene, pendingChoice: pending },
        };

        await expect(
            critChoice(ctx, { choices: { [KEY]: all[0].id } })
        ).rejects.toMatchObject({ message: API_ERRORS.CRIT_EFFECT_UNKNOWN });

        const done = await critChoice(ctx, { choices: { [KEY]: 'random' } });

        expect(eventTextOf(done.events[0])).toContain(
            textOf(critNameRef(all[1]))
        );
    });

    it('серверні кидки асистента: після вибору атака повторюється з serverRolls', async () => {
        const c = { ...on(), rng: () => 0.99 };

        const serverAttack = serverAttackMutation(deps, { serverRolls: true });

        const out = await serverAttack(c, body({ d20Roll: 1 }));

        const pending = out.scene?.pendingChoice as PendingChoice;

        expect(critPendingOf(pending)?.hidden.serverRolls).toBe(true);

        const replayAttack = vi.fn(async () => out);

        const mutation = dmOnly(
            createCritChoiceMutation({
                attack: replayAttack,
                spell: serverSpellMutation(deps),
            })
        );

        await mutation(
            { ...c, scene: { ...c.scene, pendingChoice: pending } },
            { choices: { [KEY]: effect.id } }
        );

        expect(replayAttack).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            expect.objectContaining({
                seed: critPendingOf(pending)?.hidden.seed,
            }),
            { serverRolls: true }
        );
    });

    it('the replay of a server-rolled spell keeps server dice', async () => {
        const replaySpell = vi.fn(async () => ({
            participants: [],
            events: [],
        }));

        const mutation = dmOnly(
            createCritChoiceMutation({
                attack,
                spell: replaySpell as never,
            })
        );

        const { ctx, pending } = await pendingCtx();

        const stored = critPendingOf(pending)!;

        const spellPending = {
            shown: { ...stored.shown, action: 'spell' },
            hidden: { ...stored.hidden, serverRolls: true },
        } as unknown as PendingChoice;

        await mutation(
            { ...ctx, scene: { ...ctx.scene, pendingChoice: spellPending } },
            { choices: { [KEY]: effect.id } }
        );

        expect(replaySpell).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            expect.anything(),
            { serverRolls: true }
        );
    });

    it('атака з endTurn завершує хід після вибору', async () => {
        const { ctx } = await pendingCtx({ endTurn: true });

        const out = await critChoice(ctx, { choices: { [KEY]: 'random' } });

        expect(out.scene).toMatchObject({ turnIndex: 1, pendingChoice: null });
    });

    it("прапор кампанії вимкнено до розв'язання — вибір усе одно працює", async () => {
        const { ctx } = await pendingCtx();

        const off = { ...ctx, meta: { ...ctx.meta, critChoiceByDm: false } };

        const out = await critChoice(off, { choices: { [KEY]: effect.id } });

        expect(out.events).toHaveLength(1);
        expect(out.scene?.pendingChoice).toBeNull();
    });

    it('cancel: pending знято, стан без змін, одна подія', async () => {
        const { ctx } = await pendingCtx();

        const out = await critChoice(ctx, { cancel: true });

        expect(out.scene?.pendingChoice).toBeNull();
        expect(out.participants).toBe(ctx.participants);
        expect(out.events).toHaveLength(1);
        expect(eventTextOf(out.events[0])).toBe('ДМ скасував дію');
        await expect(critChoice(on(), { cancel: true })).rejects.toMatchObject({
            code: 'action_rejected',
        });
    });

    it('схема: choices або cancel, не порожнє тіло', () => {
        expect(critChoiceSchema.safeParse({ cancel: true }).success).toBe(true);
        expect(critChoiceSchema.safeParse({ choices: {} }).success).toBe(true);
        expect(critChoiceSchema.safeParse({}).success).toBe(false);
        expect(critChoiceSchema.safeParse({ cancel: false }).success).toBe(
            false
        );
    });

    it('через пайплайн: не-DM — 403, DM — застосовано і версія/delta без request/seed', async () => {
        const { ctx } = await pendingCtx();

        const loaded = (isDM: boolean) => ({
            scene: ctx.scene,
            meta: ctx.meta,
            participants: ctx.participants,
            pending: ctx.pending,
            isDM,
            isMember: true,
        });

        const mk = (isDM: boolean): PipelineDeps => ({
            getUserId: vi.fn(async () => 'u'),
            rateLimit: vi.fn(async () => ({
                allowed: true,
                count: 1,
                limit: 30,
                retryAfterSeconds: 10,
            })),
            loadBattle: vi.fn(async () => loaded(isDM)),
            saveBattle: vi.fn(async () => ({
                battleId: 'b1',
                version: 3,
                scene: {
                    status: BattleStatus.ACTIVE,
                    round: 1,
                    turnIndex: 0,
                    pendingChoice: null,
                },
                upserted: [],
                fullIds: [],
                removed: [],
                events: [],
            })),
            publish: vi.fn(),
            loadRecentEvents: vi.fn(async () => []),
        });

        const run = (d: PipelineDeps) =>
            runBattleMutation(
                new Request('http://x/api', {
                    method: 'POST',
                    body: JSON.stringify({ choices: { [KEY]: 'random' } }),
                }),
                {
                    params: { id: 'c1', battleId: 'b1' },
                    access: 'dm',
                    allowWhileCritPending: true,
                    schema: critChoiceSchema,
                    mutate: critChoice,
                },
                d
            );

        expect((await run(mk(false))).status).toBe(403);

        const res = await run(mk(true));

        expect(res.status).toBe(200);
        expect((await res.json()).delta.scene.pendingChoice).toBeNull();
    });
});

describe('очищення pending', () => {
    const stored: PendingChoice = {
        shown: { action: 'attack', actorId: 'hero', triggers: [] },
        hidden: { request: {}, seed: 1, userId: 'u', isDM: false },
    };

    const withPending = () => {
        const c = context();

        return { ...c, scene: { ...c.scene, pendingChoice: stored } };
    };

    it('reset і complete скидають pending', () => {
        expect(resetMutation(withPending()).scene?.pendingChoice).toBeNull();
        expect(
            completeMutation(withPending(), {}).scene?.pendingChoice
        ).toBeNull();
    });

    it('rollback скидає pending, навіть якщо знімок його не знає', async () => {
        const c = withPending();

        const s = [splitParticipant(hero, { orderIndex: 0, isPending: false })];

        const snapshot = {
            seq: 4,
            state: buildSnapshotState(
                { ...c.scene, pendingChoice: null },
                s,
                diffParticipants(s, s)
            ),
        };

        const out = await createRollbackMutation(
            vi.fn(async () => [snapshot]),
            vi.fn(async () => true)
        )(c, { actionIndex: 4 });

        expect(out.scene?.pendingChoice).toBeNull();
    });
});

describe('crit-choice access and rider offers', () => {
    const KEY2 = 'rider:hero:attack:0';

    const pendingOf = (shown: Record<string, unknown>): PendingChoice => ({
        shown: { action: 'attack', actorId: 'hero', ...shown },
        hidden: {
            request: body(),
            seed: 1,
            userId: 'user-1',
            isDM: false,
        },
    });

    const mutation = (
        spy = vi.fn(async (c: BattleMutationContext) => ({
            participants: c.participants,
            pending: c.pending,
            events: [],
        }))
    ) => ({
        spy,
        run: createCritChoiceMutation({
            attack: spy as never,
            spell: vi.fn() as never,
        }),
    });

    const ctxWith = (
        pending: PendingChoice,
        over: Partial<BattleMutationContext>
    ): BattleMutationContext => {
        const c = context();

        return { ...c, ...over, scene: { ...c.scene, pendingChoice: pending } };
    };

    const offer = {
        key: KEY2,
        holderId: 'hero',
        kind: 'attack',
        die: 6,
        total: 12,
    };

    it('a player cannot resolve crit triggers', async () => {
        const { run } = mutation();

        await expect(
            run(
                ctxWith(
                    pendingOf({
                        triggers: [
                            {
                                key: KEY,
                                source: 'attack',
                                kind: 'success',
                                actorId: 'hero',
                                targetId: 'gob',
                            },
                        ],
                    }),
                    {
                        isDM: false,
                    }
                ),
                { choices: { [KEY]: 'random' } }
            )
        ).rejects.toMatchObject({ status: 403 });
    });

    it('the controller of the holder answers a rider-only pause and the answer reaches the replay', async () => {
        const { run, spy } = mutation();

        const base = context();

        const owned = base.participants.map((p) =>
            p.basicInfo.id === 'hero'
                ? {
                      ...p,
                      basicInfo: { ...p.basicInfo, controlledBy: 'user-1' },
                  }
                : p
        );

        await run(
            ctxWith(pendingOf({ triggers: [], riders: [offer] }), {
                isDM: false,
                userId: 'user-1',
                participants: owned,
            }),
            { choices: {}, riders: { [KEY2]: true } }
        );

        expect(spy).toHaveBeenCalledWith(
            expect.anything(),
            expect.anything(),
            { seed: 1, choices: {}, riderChoices: { [KEY2]: true } },
            expect.anything()
        );
    });

    it('someone else cannot answer a rider offer, and unknown offers are rejected', async () => {
        const { run } = mutation();

        await expect(
            run(
                ctxWith(pendingOf({ triggers: [], riders: [offer] }), {
                    isDM: false,
                    userId: 'stranger',
                }),
                { choices: {}, riders: { [KEY2]: true } }
            )
        ).rejects.toMatchObject({ status: 403 });

        await expect(
            run(
                ctxWith(pendingOf({ triggers: [], riders: [offer] }), {
                    isDM: true,
                }),
                { choices: {}, riders: { bogus: true } }
            )
        ).rejects.toThrow();
    });
});
