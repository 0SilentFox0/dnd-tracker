import { describe, expect, it, vi } from 'vitest';

import {
    actor,
    advance,
    asPlayer,
    attack,
    attackBody,
    cast,
    ctxOf,
    deps,
    find,
    foe,
    machine,
    openShieldWindow,
    passBy,
    reactBy,
    SPELLS,
    windowOf,
    withAbility,
    wizardOf,
} from './reaction-fixtures';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { critPendingOf } from '@/lib/utils/battle/crit-choice/pending';
import { reactionAbility } from '@/lib/utils/battle/reaction/__tests__/helpers';
import { createCritChoiceMutation } from '@/systems/d20/server/battle/crit-choice-mutation';
import type { BattleParticipant } from '@/types/battle';

const SHIELD = 'spell:shield';

const logged = (v: unknown) =>
    JSON.stringify(v, (k, x) => (k === 'timestamp' ? undefined : x));

describe('reaction scenarios', () => {
    it('1. Shield turns a hit into a miss; the next attack sees AC 20', async () => {
        const { ctx, pending } = await openShieldWindow();

        expect(pending.shown.trigger).toMatchObject({
            on: 'hitAgainst',
            total: 17,
            defense: 15,
        });

        const out = await machine()(
            asPlayer(ctx),
            reactBy(pending.shown.windowId, 'wiz', SHIELD, 1)
        );

        const wiz = find(out, 'wiz');

        expect(out.scene?.pendingChoice).toBeNull();
        expect(wiz.combatStats.currentHp).toBe(20);
        expect(wiz.spellcasting.spellSlots['1'].current).toBe(1);
        expect(wiz.actionFlags.hasUsedReaction).toBe(true);
        expect(logged(out.events)).toContain('battleLog.reaction.');

        const next = advance(ctx, out);

        const again = await attack(
            {
                ...next,
                participants: next.participants.map((p) =>
                    p.basicInfo.id === 'foe'
                        ? {
                              ...p,
                              actionFlags: {
                                  ...p.actionFlags,
                                  hasUsedAction: false,
                              },
                          }
                        : p
                ),
            },
            attackBody()
        );

        expect(windowOf(again)).toBeNull();
        expect(find(again, 'wiz').combatStats.currentHp).toBe(20);
    });

    it('2. multi-target replay keeps the first target result identical', async () => {
        const run = async (shield: boolean) => {
            const { ctx, pending } = await openShieldWindow(
                [foe(), actor('a', ParticipantSide.ALLY), wizardOf()],
                {
                    attackId: 'bow',
                    targetId: undefined,
                    targetIds: ['a', 'wiz'],
                    attackRolls: [12, 12],
                    damageRolls: [4, 4],
                }
            );

            return machine()(
                asPlayer(ctx),
                shield
                    ? reactBy(pending.shown.windowId, 'wiz', SHIELD, 1)
                    : passBy(pending.shown.windowId, 'wiz')
            );
        };

        const withShield = await run(true);

        const passed = await run(false);

        expect(find(withShield, 'a').combatStats.currentHp).toBeLessThan(20);
        expect(find(withShield, 'a').combatStats.currentHp).toBe(
            find(passed, 'a').combatStats.currentHp
        );
        expect(find(withShield, 'wiz').combatStats.currentHp).toBe(20);
        expect(find(passed, 'wiz').combatStats.currentHp).toBeLessThan(20);
    });

    const parryTarget = () =>
        withAbility(
            actor('wiz', ParticipantSide.ALLY),
            reactionAbility(
                'parry',
                { on: 'hitAgainst', attackKind: 'melee' },
                [{ kind: 'modifyStat', stat: 'armor', flat: 2 }]
            )
        );

    it('3. Parry adds +2 to this attack only; ranged attacks open no window', async () => {
        const { ctx, pending } = await openShieldWindow(
            [foe(), parryTarget()],
            { d20Roll: 11 }
        );

        const out = await machine()(
            asPlayer(ctx),
            reactBy(pending.shown.windowId, 'wiz', 'ability:skill:s1:parry')
        );

        const wiz = find(out, 'wiz');

        expect(wiz.combatStats.currentHp).toBe(20);
        expect(wiz.combatStats.armorClass).toBe(15);
        expect(wiz.actionFlags.hasUsedReaction).toBe(true);

        const ranged = await attack(
            ctxOf([foe(), parryTarget()]),
            attackBody({ attackId: 'bow', d20Roll: 11 })
        );

        expect(windowOf(ranged)).toBeNull();
    });

    it('4. no slot or spent reaction: the attack goes through at once', async () => {
        const noSlot = wizardOf('wiz', ['shield'], {
            spellcasting: {
                spellSlots: { '1': { max: 2, current: 0 } },
                knownSpells: ['shield'],
            },
        });

        const spent = wizardOf('wiz');

        spent.actionFlags = { ...spent.actionFlags, hasUsedReaction: true };

        for (const wiz of [noSlot, spent]) {
            const out = await attack(ctxOf([foe(), wiz]), attackBody());

            expect(out.scene?.pendingChoice).toBeUndefined();
            expect(find(out, 'wiz').combatStats.currentHp).toBeLessThan(20);
        }
    });

    it('5. two reactors: a pass does not close the window, order is kept', async () => {
        const prot = withAbility(
            actor('prot', ParticipantSide.ALLY),
            reactionAbility('prot', { on: 'hitAgainst', whose: 'ally' }, [
                { kind: 'modifyStat', stat: 'armor', flat: 2 },
            ])
        );

        const { ctx, pending } = await openShieldWindow([
            foe(),
            wizardOf(),
            prot,
        ]);

        expect(pending.shown.offers.map((o) => o.reactorId).sort()).toEqual([
            'prot',
            'wiz',
        ]);

        const first = await machine()(
            ctx,
            passBy(pending.shown.windowId, 'prot')
        );

        expect(windowOf(first)).not.toBeNull();

        const last = await machine()(
            asPlayer(advance(ctx, first)),
            reactBy(pending.shown.windowId, 'wiz', SHIELD, 1)
        );

        expect(last.scene?.pendingChoice).toBeNull();
        expect(find(last, 'wiz').combatStats.currentHp).toBe(20);
    });

    it('7. Hellish Rebuke after a hit: damage to the attacker, slot and reaction spent', async () => {
        const warlock = wizardOf('wiz', ['rebuke']);

        const { ctx, pending } = await openShieldWindow([foe(), warlock]);

        expect(pending.shown.trigger.on).toBe('damageTaken');
        expect(pending.shown.trigger.damage).toBeGreaterThan(0);

        const out = await machine()(
            asPlayer(ctx),
            reactBy(pending.shown.windowId, 'wiz', 'spell:rebuke', 1)
        );

        const wiz = find(out, 'wiz');

        expect(find(out, 'foe').combatStats.currentHp).toBeLessThan(20);
        expect(wiz.spellcasting.spellSlots['1'].current).toBe(1);
        expect(wiz.actionFlags.hasUsedReaction).toBe(true);
        expect(wiz.combatStats.currentHp).toBeLessThan(20);
    });

    it('8. a critical hit opens no hitAgainst window; a spell attack does', async () => {
        const crit = await attack(
            ctxOf([foe(), wizardOf()]),
            attackBody({ d20Roll: 20 })
        );

        expect(crit.scene?.pendingChoice).toBeUndefined();

        const bolt = await cast(
            ctxOf([foe(), wizardOf()], { rng: () => 0.5 }),
            {
                casterId: 'foe',
                spellId: 'firebolt',
                targetIds: ['wiz'],
                diceRolls: [4],
                castRoll: 8,
            } as never
        );

        expect(windowOf(bolt)?.shown.trigger).toMatchObject({
            on: 'hitAgainst',
            attackerId: 'foe',
            targetId: 'wiz',
            defense: 15,
        });
    });

    it('10. a reaction spell without reactionOn (Counterspell) opens no window', async () => {
        const out = await attack(
            ctxOf([foe(), wizardOf('wiz', ['counterspell'])]),
            attackBody()
        );

        expect(out.scene?.pendingChoice).toBeUndefined();
        expect(SPELLS.counterspell.casting).toBeUndefined();
    });

    it('11. reaction window first, then the crit pause keeps the reaction answers', async () => {
        const run = async () => {
            const spec = {
                attackId: 'bow',
                targetId: undefined,
                targetIds: ['wiz', 'b'],
                attackRolls: [12, 1],
                damageRolls: [4, 4],
            };

            const bodyOf = () => attackBody(spec);

            const participants: BattleParticipant[] = [
                foe(),
                wizardOf(),
                actor('b', ParticipantSide.ALLY),
            ];

            const base = ctxOf(participants, {
                meta: { ...ctxOf([]).meta, critChoiceByDm: true },
            });

            const opened = await attack(base, bodyOf());

            const reaction = windowOf(opened);

            if (!reaction) throw new Error('no reaction window');

            const afterReaction = await machine()(
                asPlayer(advance(base, opened)),
                reactBy(reaction.shown.windowId, 'wiz', SHIELD, 1)
            );

            const crit = critPendingOf(afterReaction.scene?.pendingChoice);

            if (!crit) throw new Error('no crit pause');

            expect(
                crit.hidden.reactionChoices?.[reaction.hidden.key]
            ).toHaveLength(1);

            const choices = Object.fromEntries(
                crit.shown.triggers.map((t) => [t.key, 'random' as const])
            );

            return createCritChoiceMutation({
                attack: (c, b, r, replay) =>
                    serverAttackMutation(deps as never, replay)(c, b, r),
                spell: (c, d, r) => serverSpellMutation(deps as never)(c, d, r),
            })(advance(base, afterReaction), { choices });
        };

        vi.spyOn(Math, 'random').mockReturnValue(0.3);

        const first = await run();

        const second = await run();

        vi.restoreAllMocks();

        expect(find(first, 'wiz').combatStats.currentHp).toBe(20);
        expect(find(first, 'wiz').spellcasting.spellSlots['1'].current).toBe(1);
        expect(logged(first.events)).toContain('battleLog.reaction.');
        expect(logged(second.participants)).toBe(logged(first.participants));
        expect(AttackType.MELEE).toBe('melee');
    });

    describe('12. two attacks on the same Shield wizard', () => {
        const refreshed = (ctx: ReturnType<typeof ctxOf>) => ({
            ...ctx,
            participants: ctx.participants.map((p) =>
                p.basicInfo.id === 'foe'
                    ? {
                          ...p,
                          actionFlags: {
                              ...p.actionFlags,
                              hasUsedAction: false,
                          },
                      }
                    : p
            ),
        });

        const run = async (firstHits: boolean, shield: boolean) => {
            const base = ctxOf([foe(), wizardOf()]);

            let first = await attack(
                base,
                attackBody({ d20Roll: firstHits ? 12 : 2 })
            );

            let ctx = advance(base, first);

            if (firstHits) {
                const w = windowOf(first);

                if (!w) throw new Error('no window on first hit');

                first = await machine()(
                    asPlayer(ctx),
                    passBy(w.shown.windowId, 'wiz')
                );
                ctx = advance(ctx, first);
            } else {
                expect(windowOf(first)).toBeNull();
            }

            const second = await attack(
                refreshed(ctx),
                attackBody({ d20Roll: 12 })
            );

            const w2 = windowOf(second);

            if (!w2) throw new Error('no window on second hit');

            const done = await machine()(
                asPlayer(advance(refreshed(ctx), second)),
                shield
                    ? reactBy(w2.shown.windowId, 'wiz', SHIELD, 1)
                    : passBy(w2.shown.windowId, 'wiz')
            );

            return { first, done };
        };

        it.each([
            ['first attack misses', false],
            ['first attack hit and was passed', true],
        ])('%s: only the attack after Shield sees +5', async (_n, hits) => {
            const a = await run(hits, true);

            const b = await run(hits, false);

            const afterFirst = find(a.first, 'wiz').combatStats.currentHp;

            expect(logged(a.first.participants)).toBe(
                logged(b.first.participants)
            );
            expect(afterFirst).toBe(
                hits ? find(b.first, 'wiz').combatStats.currentHp : 20
            );
            expect(find(a.done, 'wiz').combatStats.currentHp).toBe(afterFirst);
            expect(find(b.done, 'wiz').combatStats.currentHp).toBeLessThan(
                afterFirst
            );
        });
    });

    it('13. a spell attack that misses the modified AC opens no window', async () => {
        const guarded = withAbility(
            wizardOf(),
            resolved({
                id: 'guard',
                trigger: {
                    event: 'spellCast',
                    phase: 'before',
                    role: 'target',
                },
                effects: [
                    {
                        kind: 'modifyStat',
                        stat: 'armor',
                        flat: 2,
                        target: 'self',
                    },
                ],
            } as never)
        );

        const out = await cast(ctxOf([foe(), guarded], { rng: () => 0.5 }), {
            casterId: 'foe',
            spellId: 'firebolt',
            targetIds: ['wiz'],
            diceRolls: [4],
            castRoll: 8,
        } as never);

        expect(windowOf(out)).toBeNull();
        expect(find(out, 'wiz').combatStats.currentHp).toBe(20);
    });
});
