import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { courageIn, withCourage } from '@/lib/test/courage';
import {
    makeEffect,
    makeParticipant as bareParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { statWithModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    grantedAbilitiesOf,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    resolveDowned,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Ability } from '@/lib/utils/abilities/schema';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const makeParticipant = (opts: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(opts), 0);

const ctx = { round: 1, rng: seq(0), rules: DEFAULT_RULES };

const grantOf = (
    ability: Omit<Ability, 'id' | 'name'> & Partial<Ability>,
    key = 'grant:sp#0:g'
): ResolvedAbility => ({
    ...resolved(ability, { type: 'effect', id: 'sp#0@c', name: 'Spell' }),
    key,
});

const carrying = (
    id: string,
    granted: ResolvedAbility[],
    effect: Partial<ActiveEffect> = {},
    opts: { side?: ParticipantSide; hp?: number } = {}
): BattleParticipant => {
    const p = makeParticipant({ id, ...opts });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect(`fx-${granted[0]?.key ?? 'none'}`, {
                    granted: { abilities: granted, casterId: 'c' },
                    ...effect,
                }),
            ],
        },
    };
};

const hp = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)?.combatStats.currentHp;

describe('resolvedAbilitiesOf with granted abilities', () => {
    it('returns exactly the own abilities when nothing is granted', () => {
        const own = resolved({
            trigger: { event: 'turnEnd' },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const p = makeParticipant({ id: 'a', abilities: [own] });

        expect(resolvedAbilitiesOf(p)).toBe(p.battleData.resolvedAbilities);
        expect(grantedAbilitiesOf(p)).toEqual([]);
    });

    it('appends the abilities of live effects only', () => {
        const live = grantOf({
            trigger: { event: 'turnEnd' },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const dead = grantOf(
            {
                trigger: { event: 'turnEnd' },
                effects: [
                    {
                        kind: 'changeScale',
                        scale: 'courage',
                        op: 'add',
                        amount: 1,
                    },
                ],
            },
            'grant:other#0:g'
        );

        const base = carrying('a', [live]);

        const p = {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: [
                    ...base.battleData.activeEffects,
                    makeEffect('dead', {
                        duration: 0,
                        granted: { abilities: [dead], casterId: 'c' },
                    }),
                ],
            },
        };

        expect(resolvedAbilitiesOf(p).map((a) => a.key)).toEqual([live.key]);
    });

    it('dedupes by key, the newest effect wins', () => {
        const first = grantOf({
            trigger: { event: 'turnEnd' },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const second = { ...first, name: 'Newer' };

        const base = carrying('a', [first]);

        const p = {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: [
                    ...base.battleData.activeEffects,
                    makeEffect('second', {
                        granted: { abilities: [second], casterId: 'd' },
                    }),
                ],
            },
        };

        const got = resolvedAbilitiesOf(p);

        expect(got).toHaveLength(1);
        expect(got[0].name).toBe('Newer');
    });

    it('one counter for the same granted ability fired twice in a round', () => {
        const ab = grantOf({
            trigger: { event: 'turnEnd' },
            limits: { perRound: 1 },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        let ps = [carrying('a', [ab])];

        const event: AbilityEvent = { type: 'turnEnd', actorId: 'a' };

        ps = runAbilities(ps, event, ctx).participants;
        ps = runAbilities(ps, event, ctx).participants;

        expect(courageIn(ps[0])).toBe(1);
    });
});

describe('granted abilities fire through runAbilities', () => {
    it('Death Ward: lethal damage leaves 1 HP and consumes the grant', () => {
        const ward = grantOf({
            trigger: { event: 'lethalDamage' },
            effects: [{ kind: 'heal', amount: 1, revive: true }],
        });

        const holder = carrying('v', [ward], {}, { hp: 5 });

        const withConsume = {
            ...holder,
            battleData: {
                ...holder.battleData,
                activeEffects: [
                    makeEffect('ward', {
                        granted: {
                            abilities: [ward],
                            casterId: 'c',
                            consumeOnUse: true,
                        },
                    }),
                ],
            },
            combatStats: {
                ...holder.combatStats,
                currentHp: -3,
                status: 'dead' as const,
            },
        };

        const r = resolveDowned(
            [withConsume],
            { victimId: 'v', actorId: null },
            ctx
        );

        expect(r.survived).toBe(true);
        expect(r.participants[0].combatStats).toMatchObject({
            currentHp: 1,
            status: 'active',
        });
        expect(r.participants[0].battleData.activeEffects).toHaveLength(0);
    });

    it('only the first survive ability fires when both could', () => {
        const heal = (key: string) =>
            grantOf(
                {
                    trigger: { event: 'lethalDamage' },
                    effects: [{ kind: 'heal', amount: 1, revive: true }],
                },
                key
            );

        const first = heal('own:relentless');

        const ward = heal('grant:ward');

        const base = makeParticipant({ id: 'v', hp: 5 });

        const victim = {
            ...base,
            battleData: {
                ...base.battleData,
                resolvedAbilities: [first],
                activeEffects: [
                    makeEffect('ward', {
                        granted: {
                            abilities: [ward],
                            casterId: 'c',
                            consumeOnUse: true,
                        },
                    }),
                ],
            },
            combatStats: {
                ...base.combatStats,
                currentHp: -3,
                status: 'dead' as const,
            },
        };

        const r = resolveDowned(
            [victim],
            { victimId: 'v', actorId: null },
            ctx
        );

        expect(r.survived).toBe(true);
        expect(r.participants[0].battleData.activeEffects).toHaveLength(1);
    });

    it('Blink: a 50% turn-end ability fires on a low roll and not on a high one', () => {
        const blink = grantOf({
            trigger: { event: 'turnEnd' },
            limits: { chance: 50 },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const event: AbilityEvent = { type: 'turnEnd', actorId: 'a' };

        const lucky = runAbilities([carrying('a', [blink])], event, {
            ...ctx,
            rng: seq(0.2),
        });

        const unlucky = runAbilities([carrying('a', [blink])], event, {
            ...ctx,
            rng: seq(0.8),
        });

        expect(lucky.fired).toEqual([blink.key]);
        expect(unlucky.fired).toEqual([]);
    });

    it('Fire Shield: a melee hit on the holder burns the attacker, a ranged one does not', () => {
        const shield = grantOf({
            trigger: { event: 'hit', role: 'target', attackKind: 'melee' },
            effects: [{ kind: 'dealDamage', amount: 2, target: 'eventActor' }],
        });

        const ps = [
            makeParticipant({ id: 'a', side: ParticipantSide.ENEMY }),
            carrying('h', [shield]),
        ];

        const hit = (attackKind: 'melee' | 'ranged'): AbilityEvent => ({
            type: 'hit',
            actorId: 'a',
            targetId: 'h',
            attackKind,
            damage: 4,
        });

        expect(hp(runAbilities(ps, hit('melee'), ctx).participants, 'a')).toBe(
            18
        );
        expect(hp(runAbilities(ps, hit('ranged'), ctx).participants, 'a')).toBe(
            20
        );
    });

    it('Hex: extra damage only on a marked target', () => {
        const hex = grantOf({
            trigger: { event: 'hit', role: 'attacker' },
            condition: { type: 'hasMark', who: 'eventTarget', markId: 'hex' },
            effects: [{ kind: 'dealDamage', amount: 3, target: 'eventTarget' }],
        });

        const marked = (id: string): BattleParticipant => {
            const p = makeParticipant({ id, side: ParticipantSide.ENEMY });

            return {
                ...p,
                battleData: {
                    ...p.battleData,
                    activeEffects: [
                        makeEffect('m', {
                            type: 'debuff',
                            abilityKey: 'mark:hex',
                            source: { participantId: 'c', name: 'c' },
                        }),
                    ],
                },
            };
        };

        const caster = carrying('c', [hex]);

        const hitOn = (targetId: string): AbilityEvent => ({
            type: 'hit',
            actorId: 'c',
            targetId,
            attackKind: 'melee',
            damage: 4,
        });

        const ps = [
            caster,
            marked('m'),
            makeParticipant({ id: 'u', side: ParticipantSide.ENEMY }),
        ];

        expect(hp(runAbilities(ps, hitOn('m'), ctx).participants, 'm')).toBe(
            17
        );
        expect(hp(runAbilities(ps, hitOn('u'), ctx).participants, 'u')).toBe(
            20
        );
    });

    it('a granted passive modifier counts, a foreign-system one does not', () => {
        const bonus = grantOf(
            {
                trigger: { event: 'passive' },
                effects: [{ kind: 'modifyStat', stat: 'attackBonus', flat: 2 }],
            },
            'grant:sp#0:bonus'
        );

        const foreign = grantOf(
            {
                trigger: { event: 'passive' },
                effects: [
                    { kind: 'wfrpArmour', head: 1, body: 1, arm: 1, leg: 1 },
                ] as never,
            },
            'grant:sp#0:armour'
        );

        expect(
            statWithModifiers([carrying('a', [bonus])], 'a', 'attackBonus', 0)
        ).toBe(2);
        expect(
            statWithModifiers([carrying('a', [foreign])], 'a', 'attackBonus', 0)
        ).toBe(0);
    });
});

describe('granted abilities and the snapshot', () => {
    it('a grant does not change the stored snapshot or its hash', () => {
        const plain = makeParticipant({ id: 'a' });

        const granted = carrying('a', [
            grantOf({
                trigger: { event: 'turnEnd' },
                effects: [
                    {
                        kind: 'changeScale',
                        scale: 'courage',
                        op: 'add',
                        amount: 1,
                    },
                ],
            }),
        ]);

        const place = { orderIndex: 0, isPending: false };

        const before = splitParticipant(plain, place);

        const after = splitParticipant(granted, place);

        expect(after.snapshotHash).toBe(before.snapshotHash);
        expect(after.snapshot).toEqual(before.snapshot);
    });
});
