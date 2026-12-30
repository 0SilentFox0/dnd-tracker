import { describe, expect, it } from 'vitest';

import {
    actor,
    advance,
    asPlayer,
    find,
    foe,
    machine,
    openShieldWindow,
    passBy,
    reactBy,
    windowOf,
    withAbility,
    wizardOf,
} from './reaction-fixtures';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { EXPIRE_SKEW_MS } from '@/lib/server/battles/mutations/counter-window/answer';
import { serverCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-default';
import { reactionAbility } from '@/lib/utils/battle/reaction/__tests__/helpers';
import { BattleAccessError } from '@/lib/utils/battle/store';

const SHIELD = 'spell:shield';

// hits AC 15 but not AC 20: Shield alone turns it into a miss
const HIT = { d20Roll: 12, damageRolls: [4] };

const guard = () =>
    withAbility(
        actor('guard', ParticipantSide.ALLY, {
            basicInfo: {
                ...wizardOf().basicInfo,
                id: 'guard',
                name: 'guard',
                controlledBy: 'user-2',
            },
        }),
        reactionAbility('guard', { on: 'hitAgainst', whose: 'ally' }, [
            { kind: 'modifyStat', stat: 'armor', flat: 2 },
        ])
    );

const alone = () => openShieldWindow([foe(), wizardOf()], HIT);

const withGuard = () => openShieldWindow([foe(), wizardOf(), guard()], HIT);

const slotsOf = (out: Parameters<typeof find>[0]) =>
    find(out, 'wiz').spellcasting.spellSlots['1'].current;

const texts = (out: { events: unknown }) => JSON.stringify(out.events);

describe('who may answer a reaction offer', () => {
    it.each([
        ['a stranger', 'user-9'],
        ['the owner of another reactor', 'user-2'],
    ])('%s cannot spend it', async (_name, userId) => {
        const { ctx, pending } = await withGuard();

        await expect(
            machine()(
                asPlayer(ctx, userId),
                reactBy(pending.shown.windowId, 'wiz', SHIELD, 1)
            )
        ).rejects.toBeInstanceOf(BattleAccessError);
    });

    it("the DM may pass for a player but not spend the player's reaction", async () => {
        const { ctx, pending } = await alone();

        await expect(
            machine()(ctx, reactBy(pending.shown.windowId, 'wiz', SHIELD, 1))
        ).rejects.toBeInstanceOf(BattleAccessError);
    });

    it('a participant without an offer has nothing to answer', async () => {
        const { ctx, pending } = await alone();

        await expect(
            machine()(ctx, passBy(pending.shown.windowId, 'foe'))
        ).rejects.toMatchObject({ status: 409 });
    });

    it('a reactor who left the battle cannot answer', async () => {
        const { ctx, pending } = await withGuard();

        const without = {
            ...asPlayer(ctx),
            participants: ctx.participants.filter(
                (p) => p.basicInfo.id !== 'wiz'
            ),
        };

        await expect(
            machine()(without, passBy(pending.shown.windowId, 'wiz'))
        ).rejects.toMatchObject({ status: 409 });
    });

    it('the first answer is final', async () => {
        const { ctx, pending } = await withGuard();

        const { windowId } = pending.shown;

        const passed = await machine()(asPlayer(ctx), passBy(windowId, 'wiz'));

        const next = advance(ctx, passed);

        await expect(
            machine()(asPlayer(next), reactBy(windowId, 'wiz', SHIELD, 1))
        ).rejects.toMatchObject({ status: 409 });
    });
});

describe('when the reaction window closes', () => {
    it('the last answer replays the attack once and charges the reactor once', async () => {
        const { ctx, pending } = await withGuard();

        const { windowId } = pending.shown;

        const first = await machine()(
            asPlayer(ctx),
            reactBy(windowId, 'wiz', SHIELD, 1)
        );

        expect(windowOf(first)?.shown.windowId).toBe(windowId);
        expect(slotsOf(first)).toBe(2);
        expect(find(first, 'wiz').actionFlags.hasUsedReaction).toBe(false);

        const last = await machine()(
            asPlayer(advance(ctx, first), 'user-2'),
            passBy(windowId, 'guard')
        );

        expect(last.scene?.pendingChoice).toBeNull();
        expect(find(last, 'wiz').combatStats.currentHp).toBe(20);
        expect(slotsOf(last)).toBe(1);
        expect(find(last, 'wiz').actionFlags.hasUsedReaction).toBe(true);
        expect(find(last, 'guard').actionFlags.hasUsedReaction).toBe(false);
        expect(find(last, 'foe').actionFlags.hasUsedAction).toBe(true);

        await expect(
            machine()(
                asPlayer(advance(ctx, last), 'user-2'),
                passBy(windowId, 'guard')
            )
        ).rejects.toMatchObject({ status: 409 });
    });

    it("a player's pass lets the DM's attack through with the DM's rights", async () => {
        const { ctx, pending } = await alone();

        const out = await machine()(
            asPlayer(ctx),
            passBy(pending.shown.windowId, 'wiz')
        );

        expect(texts(out)).not.toContain('replayFailed');
        expect(find(out, 'wiz').combatStats.currentHp).toBeLessThan(20);
        expect(slotsOf(out)).toBe(2);
    });

    it.each(['expire', 'closeAll'] as const)(
        '%s passes only for those who stayed silent',
        async (action) => {
            const { ctx, pending } = await withGuard();

            const { windowId, deadline } = pending.shown;

            const first = await machine()(
                asPlayer(ctx),
                reactBy(windowId, 'wiz', SHIELD, 1)
            );

            const out = await machine(() => Date.parse(deadline))(
                advance(ctx, first),
                { action, windowId }
            );

            expect(out.scene?.pendingChoice).toBeNull();
            expect(find(out, 'wiz').combatStats.currentHp).toBe(20);
            expect(slotsOf(out)).toBe(1);
            expect(find(out, 'guard').actionFlags.hasUsedReaction).toBe(false);
        }
    );

    it('any player may expire it, but no sooner than the clock skew before the deadline', async () => {
        const { ctx, pending } = await alone();

        const { windowId, deadline } = pending.shown;

        const expireAt = (ms: number) =>
            machine(() => Date.parse(deadline) - ms)(asPlayer(ctx, 'user-9'), {
                action: 'expire',
                windowId,
            });

        await expect(expireAt(EXPIRE_SKEW_MS + 1)).rejects.toMatchObject({
            code: 'action_rejected',
        });

        const out = await expireAt(EXPIRE_SKEW_MS);

        expect(out.scene?.pendingChoice).toBeNull();
    });

    it('an attack that became illegal meanwhile closes the window and charges nobody', async () => {
        const { ctx, pending } = await alone();

        const fallen = {
            ...ctx,
            participants: ctx.participants.map((p) =>
                p.basicInfo.id === 'foe'
                    ? {
                          ...p,
                          combatStats: {
                              ...p.combatStats,
                              currentHp: 0,
                              status: CombatStatus.DEAD,
                          },
                      }
                    : p
            ),
        };

        const out = await machine()(
            asPlayer(fallen),
            reactBy(pending.shown.windowId, 'wiz', SHIELD, 1)
        );

        expect(out.scene?.pendingChoice).toBeNull();
        expect(out.participants).toEqual(fallen.participants);
        expect(texts(out)).toContain('battleLog.reaction.replayFailed');
    });

    it('an unexpected failure is not swallowed as a closed window', async () => {
        const { ctx, pending } = await alone();

        const broken = serverCounterWindowMutation({
            attack: async () => {
                throw new TypeError('boom');
            },
        });

        await expect(
            broken(asPlayer(ctx), passBy(pending.shown.windowId, 'wiz'))
        ).rejects.toThrow('boom');
    });
});

describe('what the table learns from an answer', () => {
    it("a player's pass is logged, the pass of a DM creature is not", async () => {
        const dmWizard = actor('dmwiz', ParticipantSide.ALLY, {
            basicInfo: {
                ...wizardOf().basicInfo,
                id: 'dmwiz',
                name: 'dmwiz',
                controlledBy: 'dm',
            },
            spellcasting: wizardOf().spellcasting,
        });

        const { ctx, pending } = await openShieldWindow(
            [foe(), dmWizard, guard()],
            {
                ...HIT,
                targetId: 'dmwiz',
            }
        );

        const { windowId } = pending.shown;

        const byDm = await machine()(ctx, passBy(windowId, 'dmwiz'));

        expect(windowOf(byDm)?.shown.windowId).toBe(windowId);
        expect(byDm.events).toEqual([]);

        const other = await withGuard();

        const byPlayer = await machine()(
            asPlayer(other.ctx),
            passBy(other.pending.shown.windowId, 'wiz')
        );

        expect(texts(byPlayer)).toContain('battleLog.reaction.passed');
    });
});
