import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    BattleStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import type { PlanUpdateBody } from '@/lib/schemas/battle/plan';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createPlanUpdateMutation } from '@/lib/server/battles/mutations/plan/plan-update-mutation';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';

const resolve = vi.hoisted(() => vi.fn());

const cleanup = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/battle-maps/background-cleanup', () => ({
    removeUnreferencedBackgrounds: cleanup,
}));

vi.mock('@/lib/supabase/storage/battle-map-storage', () => ({
    resolveMapBackgroundForPersistence: resolve,
}));

const body = (triggers: unknown[]): PlanUpdateBody =>
    ({ triggers }) as unknown as PlanUpdateBody;

const trig = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    label: id,
    mode: 'ask',
    repeat: false,
    enabled: true,
    when: { type: 'roundStart', round: 2 },
    conditions: [],
    actions: [{ type: 'weather', weather: 'rain' }],
    ...over,
});

const update = createPlanUpdateMutation('c1');

beforeEach(() => {
    resolve.mockReset();
    cleanup.mockReset();
    resolve.mockImplementation(async (bg: string) => ({
        ok: true,
        background: bg,
    }));
});

describe('plan-update', () => {
    it('refuses a plan edited over triggers that changed meanwhile', async () => {
        const ctx = context({ participants: [], isDM: true });

        ctx.meta.plan = {
            triggers: [trig('theirs')] as never,
            state: { fired: {}, pending: [] },
        };

        const edit = (over: unknown[]) =>
            update(ctx, {
                ...body([trig('mine')]),
                _base: { triggers: fieldFingerprint(over) },
            });

        await expect(edit([])).rejects.toMatchObject({
            status: 409,
            issues: [{ path: ['triggers'] }],
        });
        await expect(edit([trig('theirs')])).resolves.toBeTruthy();
    });

    it('accepts slot refs in a prepared battle', async () => {
        const ctx = context({
            participants: [],
            isDM: true,
        });

        ctx.scene.status = BattleStatus.PREPARED;
        ctx.meta.setup = [
            {
                id: 'unit1',
                type: ParticipantSourceType.UNIT,
                side: ParticipantSide.ENEMY,
                quantity: 2,
            },
        ];

        const out = await update(
            ctx,
            body([
                trig('t', {
                    when: { type: 'turnStart', participantId: 'slot:unit1:2' },
                }),
            ])
        );

        expect(out.scene?.plan?.triggers).toHaveLength(1);
        expect(out.events).toEqual([]);
    });

    it('accepts runtime ids in an active battle and rejects unknown ones', async () => {
        const ctx = context({ participants: [participant('a')], isDM: true });

        const ok = await update(
            ctx,
            body([
                trig('t', { when: { type: 'turnStart', participantId: 'a' } }),
            ])
        );

        expect(ok.scene?.plan?.triggers[0].id).toBe('t');

        await expect(
            update(
                ctx,
                body([
                    trig('t', {
                        when: { type: 'turnStart', participantId: 'nope' },
                    }),
                ])
            )
        ).rejects.toMatchObject({
            status: 400,
            message: API_ERRORS.BATTLE_PLAN_INVALID_REF,
        });
    });

    it('rejects revealReserve ids outside the reserve', async () => {
        const ctx = context({ participants: [participant('a')], isDM: true });

        await expect(
            update(
                ctx,
                body([
                    trig('t', {
                        actions: [
                            { type: 'revealReserve', participantIds: ['a'] },
                        ],
                    }),
                ])
            )
        ).rejects.toMatchObject({ status: 400 });
    });

    it('stores an uploaded background as a URL', async () => {
        resolve.mockResolvedValue({
            ok: true,
            background: 'https://cdn.test/bg.webp',
        });

        const out = await update(
            context({ isDM: true }),
            body([
                trig('t', {
                    actions: [
                        {
                            type: 'background',
                            url: 'data:image/png;base64,AAA',
                        },
                    ],
                }),
            ])
        );

        expect(out.scene?.plan?.triggers[0].actions[0]).toEqual({
            type: 'background',
            url: 'https://cdn.test/bg.webp',
        });
        expect(resolve).toHaveBeenCalledWith('data:image/png;base64,AAA', {
            campaignId: 'c1',
        });
    });

    it('prunes state of removed triggers and nulls an empty plan', async () => {
        const ctx = context({ isDM: true });

        ctx.meta.plan = {
            triggers: [trig('keep'), trig('gone')] as never,
            state: {
                fired: { keep: 1, gone: 1 },
                pending: [
                    {
                        id: 'p',
                        triggerId: 'gone',
                        firedAt: { round: 1, seq: 1 },
                    },
                ],
            },
        };

        const out = await update(ctx, body([trig('keep')]));

        expect(out.scene?.plan?.state).toEqual({
            fired: { keep: 1 },
            pending: [],
        });

        const empty = await update(ctx, body([]));

        expect(empty.scene?.plan).toBeNull();
    });

    it('keeps a spent reserve trigger and its refs when another trigger is saved', async () => {
        const ctx = context({ participants: [participant('a')], isDM: true });

        const spent = trig('spent', {
            actions: [{ type: 'revealReserve', participantIds: ['gone'] }],
        });

        ctx.meta.plan = {
            triggers: [spent] as never,
            state: { fired: { spent: 1 }, pending: [] },
        };

        const out = await update(ctx, body([spent, trig('other')]));

        expect(out.scene?.plan?.triggers).toHaveLength(2);
        expect(out.scene?.plan?.state.fired).toEqual({ spent: 1 });
    });

    it('accepts a local http storage background but rejects data URLs after resolve', async () => {
        resolve.mockResolvedValue({
            ok: true,
            background:
                'http://127.0.0.1:54321/storage/v1/object/public/battle-maps/x.webp',
        });

        const ok = await update(
            context({ isDM: true }),
            body([
                trig('t', {
                    actions: [
                        {
                            type: 'background',
                            url: 'data:image/png;base64,AAA',
                        },
                    ],
                }),
            ])
        );

        expect(ok.scene?.plan).toBeTruthy();

        resolve.mockResolvedValue({
            ok: true,
            background: 'data:image/png;base64,AAA',
        });

        await expect(
            update(
                context({ isDM: true }),
                body([
                    trig('t', {
                        actions: [
                            {
                                type: 'background',
                                url: 'data:image/png;base64,AAA',
                            },
                        ],
                    }),
                ])
            )
        ).rejects.toMatchObject({ status: 400 });
    });

    it('releases a replaced plan background after save, keeps retained ones', async () => {
        const bg = (url: string) =>
            trig('t', { actions: [{ type: 'background', url }] });

        const ctx = context({ participants: [participant('a')], isDM: true });

        ctx.meta.plan = {
            triggers: [
                bg('https://s/old.png'),
                { ...bg('https://s/keep.png'), id: 'k' },
            ] as never,
            state: { fired: {}, pending: [] },
        };

        const out = await update(
            ctx,
            body([
                bg('https://s/new.png'),
                { ...bg('https://s/keep.png'), id: 'k' },
            ])
        );

        expect(cleanup).not.toHaveBeenCalled();

        await out.afterSave?.();

        expect(cleanup).toHaveBeenCalledWith('c1', ['https://s/old.png']);
    });
});
