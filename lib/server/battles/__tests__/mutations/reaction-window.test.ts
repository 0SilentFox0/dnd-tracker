import { describe, expect, it } from 'vitest';

import {
    actor,
    asPlayer,
    ctxOf,
    foe,
    machine,
    openShieldWindow,
    passBy,
    reactBy,
    windowOf,
    withAbility,
    wizardOf,
} from './reaction-fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { redactPendingForPlayers } from '@/lib/utils/battle/pipeline/public-pending';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { reactionAbility } from '@/lib/utils/battle/reaction/__tests__/helpers';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';

const player = (ctx: BattleMutationContext, userId = 'user-1') => ({
    ...ctx,
    userId,
    isDM: false,
});

const dmAlly = (controlledBy = 'dm') =>
    actor('dmwiz', ParticipantSide.ALLY, {
        basicInfo: {
            ...wizardOf().basicInfo,
            id: 'dmwiz',
            controlledBy,
        },
        spellcasting: wizardOf().spellcasting,
    });

const prot = () =>
    withAbility(
        actor('prot', ParticipantSide.ALLY, {
            basicInfo: {
                ...wizardOf().basicInfo,
                id: 'prot',
                controlledBy: 'user-2',
            },
        }),
        reactionAbility('prot', { on: 'hitAgainst', whose: 'ally' }, [
            { kind: 'modifyStat', stat: 'armor', flat: 2 },
        ])
    );

const twoReactors = () => openShieldWindow([foe(), wizardOf(), prot()]);

describe('reaction window operation', () => {
    it('pass of one of two reactors keeps the window open', async () => {
        const { ctx, pending } = await twoReactors();

        const out = await machine()(
            player(ctx),
            passBy(pending.shown.windowId, 'wiz')
        );

        const next = windowOf(out);

        expect(next).not.toBeNull();
        expect(
            next?.shown.offers.find((o) => o.reactorId === 'wiz')?.answer
        ).toBe('pass');
        expect(out.scene?.pendingChoice).toBeDefined();
    });

    it('a player cannot pass for someone else', async () => {
        const { ctx, pending } = await twoReactors();

        await expect(
            machine()(
                player(ctx, 'user-9'),
                passBy(pending.shown.windowId, 'wiz')
            )
        ).rejects.toBeInstanceOf(BattleAccessError);
    });

    it('the DM may pass for a player', async () => {
        const { ctx, pending } = await openShieldWindow();

        const out = await machine()(ctx, passBy(pending.shown.windowId, 'wiz'));

        expect(out.scene?.pendingChoice).toBeNull();
    });

    it('a player cannot answer a DM-controlled offer', async () => {
        const { ctx, pending } = await openShieldWindow([foe(), dmAlly()], {
            targetId: 'dmwiz',
        });

        await expect(
            machine()(
                player(ctx),
                reactBy(pending.shown.windowId, 'dmwiz', 'spell:shield', 1)
            )
        ).rejects.toBeInstanceOf(BattleAccessError);
    });

    it('an unknown option is stale', async () => {
        const { ctx, pending } = await openShieldWindow();

        await expect(
            machine()(
                asPlayer(ctx),
                reactBy(pending.shown.windowId, 'wiz', 'spell:nothing')
            )
        ).rejects.toMatchObject({ status: 409 });
    });

    it('a slot level outside the offered ones is rejected', async () => {
        const { ctx, pending } = await openShieldWindow();

        const optionId = pending.shown.offers[0].options[0].id;

        await expect(
            machine()(asPlayer(ctx), reactBy(pending.shown.windowId, 'wiz', optionId, 9))
        ).rejects.toBeInstanceOf(BattleRuleError);
    });

    it('expire before the deadline is rejected with retryAfterMs', async () => {
        const { ctx, pending } = await openShieldWindow();

        const deadline = Date.parse(pending.shown.deadline);

        await expect(
            machine(() => deadline - 5000)(ctx, {
                action: 'expire',
                windowId: pending.shown.windowId,
            })
        ).rejects.toMatchObject({ params: { retryAfterMs: 5000 } });
    });

    it('expire after the deadline replays the action without reactions', async () => {
        const { ctx, pending } = await openShieldWindow();

        const out = await machine(() => Date.parse(pending.shown.deadline) + 1)(
            ctx,
            { action: 'expire', windowId: pending.shown.windowId }
        );

        expect(out.scene?.pendingChoice).toBeNull();
        expect(JSON.stringify(out.events)).toContain(
            'battleLog.reaction.expired'
        );
        expect(
            out.participants.find((p) => p.basicInfo.id === 'wiz')?.combatStats
                .currentHp
        ).toBeLessThan(20);
    });

    it('closeAll: a player is refused, the DM replays', async () => {
        const { ctx, pending } = await openShieldWindow();

        const body = {
            action: 'closeAll',
            windowId: pending.shown.windowId,
        } as const;

        await expect(machine()(player(ctx), body)).rejects.toBeInstanceOf(
            BattleAccessError
        );

        const out = await machine()(ctx, body);

        expect(out.scene?.pendingChoice).toBeNull();
    });

    it('a stale windowId is rejected', async () => {
        const { ctx } = await openShieldWindow();

        await expect(
            machine()(ctx, passBy('other', 'wiz'))
        ).rejects.toMatchObject({ status: 409 });
    });

    it('a counter action inside a reaction window is stale', async () => {
        const { ctx, pending } = await openShieldWindow();

        await expect(
            machine()(ctx, {
                action: 'counter',
                windowId: pending.shown.windowId,
                reactorId: 'wiz',
            })
        ).rejects.toMatchObject({ status: 409 });
    });

    it('the player delta carries no DM offers', async () => {
        const { pending } = await openShieldWindow([
            foe(),
            wizardOf(),
            dmAlly(),
        ]);

        const redacted = redactPendingForPlayers(pending.shown) as {
            offers: { reactorId: string }[];
        };

        expect(redacted.offers.map((o) => o.reactorId)).toEqual(['wiz']);
    });

    it('the mage of a second DM is a DM offer: no offer and no numbers for the players, the first DM answers', async () => {
        const { meta } = ctxOf([]);

        const { ctx, pending } = await openShieldWindow(
            [foe(), dmAlly('co-dm')],
            { targetId: 'dmwiz' },
            { meta: { ...meta, dmUserIds: ['dm-user', 'co-dm'] } }
        );

        const redacted = redactPendingForPlayers(pending.shown);

        expect(pending.shown.offers).toMatchObject([{ dm: true }]);
        expect(redacted).toMatchObject({ offers: [], dmDeciding: true });
        expect(redacted).not.toHaveProperty('trigger.total');

        const out = await machine()(
            ctx,
            reactBy(pending.shown.windowId, 'dmwiz', 'spell:shield', 1)
        );

        expect(out.scene?.pendingChoice).toBeNull();
    });
});
