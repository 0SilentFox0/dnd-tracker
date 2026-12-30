// Six answers a tidy-up would be tempted to change; the expectations are what the code does today
import { describe, expect, it } from 'vitest';

import {
    ability,
    castReaction,
    fight,
    fighter,
    flags,
    HIT,
    marked,
    QUICK,
    rules,
    stance,
    stateOf,
    useAction,
    useBonus,
} from './quirks';

import '@/lib/server/systems/registry';
import { EffectMarker } from '@/lib/constants/battle';
import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import {
    BOW,
    FLAIL,
    SWORD,
} from '@/lib/utils/battle/attack/__tests__/counter-blow/kit';
import { refundStrike } from '@/lib/utils/battle/checks/strike-refund';
import { canStartAttack } from '@/lib/utils/battle/interaction/can-start-attack';
import { MANEUVER_RUNNERS } from '@/lib/utils/battle/maneuvers';
import { executeReactions } from '@/lib/utils/battle/reaction/execute';
import { coreActionMutation } from '@/systems/d20/server/battle/core-action-mutation';

const use = (participantId: string, abilityKey: string) => ({
    participantId,
    abilityKey,
});

const quickened = ability('quickened', { event: 'passive' }, [
    { kind: 'modifyStat', stat: 'actionsPerTurn', flat: 1 },
]);

const attack = serverAttackMutation(undefined, { serverRolls: true });

const swing = (attackerId: string, targetId: string) => ({
    attackerId,
    targetId,
    attackId: 'sword',
    d20Roll: 15,
    damageRolls: [1],
    endTurn: false,
});

const riposte = ability('riposte', { event: 'hit', role: 'target' }, [
    { kind: 'strikeBack', usesReaction: true },
]);

const twice = ability('twice', { event: 'passive' }, [
    { kind: 'flag', flag: 'extraRetaliations', count: 1 },
]);

describe('a lost action with a pool of extra actions', () => {
    it('raises the flag, keeps the pool; the server refuses, the client offers', async () => {
        const out = nextTurnMutation(
            fight([
                fighter({ id: 'a' }),
                fighter({
                    id: 'b',
                    abilities: [HIT, quickened],
                    data: {
                        activeEffects: [marked(EffectMarker.SKIP_ACTION)],
                    },
                }),
            ])
        );

        expect(stateOf(out.participants, 'b')).toEqual({
            flags: flags(true, false, false),
            pool: 1,
            effects: [EffectMarker.SKIP_ACTION],
        });

        const b = out.participants[1];

        expect(canStartAttack(b, rules)).toBe(true);

        await expect(
            useAction(
                fight(out.participants, {
                    scene: { ...fight([]).scene, turnIndex: 1 },
                }),
                use('b', HIT.key)
            )
        ).rejects.toThrow('errors.actionUsed');
    });
});

describe('a dive', () => {
    const diver = () => fighter({ id: 'a', data: { pendingExtraActions: 2 } });

    it('raises the flag and leaves the pool alone', () => {
        const out = MANEUVER_RUNNERS.dive([diver(), fighter({ id: 'b' })], {
            actorId: 'a',
            targetIds: ['b'],
            percentOfAttack: 100,
            name: 'Dive',
            round: 1,
            rules,
        } as never);

        expect(stateOf(out.participants, 'a')).toEqual({
            flags: flags(true, false, false),
            pool: 2,
            effects: [],
        });
    });
});

describe('the start of a turn', () => {
    const held = () =>
        fighter({
            id: 'b',
            data: {
                activeEffects: [
                    marked(EffectMarker.NO_BONUS_ACTION),
                    marked(EffectMarker.NO_REACTION),
                ],
            },
        });

    it('of a usual turn obeys the bans', () => {
        const out = nextTurnMutation(fight([fighter({ id: 'a' }), held()]));

        expect(stateOf(out.participants, 'b')).toEqual({
            flags: flags(false, true, true),
            effects: [EffectMarker.NO_BONUS_ACTION, EffectMarker.NO_REACTION],
        });
    });

    it('of an extra turn resets everything and ignores them', () => {
        const b = held();

        b.actionFlags = flags(true, true, true, true);

        const out = nextTurnMutation(
            fight([fighter({ id: 'a' }), b], {
                scene: { ...fight([]).scene, turnIndex: 1 },
            })
        );

        expect(out.scene?.turnIndex).toBe(1);
        expect(stateOf(out.participants, 'b')).toEqual({
            flags: flags(false, false, false),
            pool: 0,
            effects: [EffectMarker.NO_BONUS_ACTION, EffectMarker.NO_REACTION],
        });
    });
});

const answering = () =>
    fighter({
        id: 'b',
        enemy: true,
        abilities: [riposte],
        data: { activeEffects: [stance] },
    });

describe('states that last until an own action', () => {
    const b = () =>
        fighter({ id: 'b', enemy: true, data: { activeEffects: [stance] } });

    it('end with a reaction spell', async () => {
        const out = await castReaction([fighter({ id: 'a' }), b()], 'b');

        expect(stateOf(out.participants, 'b')).toEqual({
            flags: flags(false, false, true),
            effects: [],
        });
    });

    it('end with a reaction ability', () => {
        const parry = ability(
            'parry',
            { event: 'reaction', on: 'hitAgainst' },
            [
                {
                    kind: 'applyCondition',
                    condition: EffectMarker.NO_FREE_ATTACKS,
                    duration: { rounds: 1 },
                    target: 'self',
                },
            ]
        );

        const reactor = b();

        reactor.battleData.resolvedAbilities = [parry];

        const flow = {
            ps: [fighter({ id: 'a' }), reactor],
            messages: [],
            summons: [],
            ctx: { round: 1, rng: () => 0.5, rules },
        };

        executeReactions(flow, {
            info: { on: 'hitAgainst', attackerId: 'a', targetId: 'b' },
            spells: new Map(),
            offers: [
                {
                    reactorId: 'b',
                    dm: true,
                    options: [
                        {
                            id: 'o',
                            kind: 'ability',
                            abilityKey: parry.key,
                            slotLevels: [],
                            label: 'parry',
                        },
                    ],
                },
            ],
            chosen: [{ reactorId: 'b', optionId: 'o' }],
        });

        const state = stateOf(flow.ps, 'b');

        expect(state.flags).toEqual(flags(false, false, true));
        expect(state.effects).not.toContain('stance');
    });

    it('stay through a strike back', async () => {
        const out = await attack(
            fight([fighter({ id: 'a' }), answering()]),
            swing('a', 'b')
        );

        expect(stateOf(out.participants, 'b')).toEqual({
            flags: flags(false, false, true),
            strikeBacks: 1,
            effects: ['stance'],
        });
    });

    // an opportunity strike is the one strike out of turn that ends them
    it('end with an opportunity strike', () => {
        const map = { cols: 10, rows: 8, background: null, opacity: 0.3 };

        const a = fighter({ id: 'a', data: { position: { x: 2, y: 2 } } });

        const guard = fighter({
            id: 'b',
            enemy: true,
            data: { position: { x: 3, y: 2 }, activeEffects: [stance] },
        });

        const base = fight([a, guard]);

        const out = moveMutation(
            { ...base, meta: { ...base.meta, map } },
            { participantId: 'a', to: { x: 0, y: 2 } }
        );

        expect(out.events?.some((e) => e.type === 'opportunity')).toBe(true);
        expect(stateOf(out.participants, 'b')).toEqual({
            flags: flags(false, false, true),
            effects: [],
        });
    });

    it('stay through a readied attack', () => {
        const holder = fighter({
            id: 'b',
            enemy: true,
            attacks: [SWORD, FLAIL, BOW],
            data: {
                readied: { kind: 'attack', round: 1 },
                activeEffects: [stance],
            },
        });

        const out = coreActionMutation(fight([fighter({ id: 'a' }), holder]), {
            action: 'readiedAttack',
            participantId: 'b',
            targetId: 'a',
        });

        const state = stateOf(out.participants, 'b');

        expect(state.flags).toEqual(flags(false, false, true));
        expect(state.effects).toEqual(['stance']);
    });
});

describe('a strike back and the reaction', () => {
    const table = () => [
        fighter({ id: 'a' }),
        fighter({ id: 'b', enemy: true, abilities: [riposte, twice] }),
    ];

    it('raises the flag on the last allowed strike only', async () => {
        const first = await attack(fight(table()), swing('a', 'b'));

        expect(stateOf(first.participants, 'b')).toEqual({
            flags: flags(false, false, false),
            strikeBacks: 1,
            effects: [],
        });

        const rested = first.participants.map((p) =>
            p.basicInfo.id === 'a'
                ? { ...p, actionFlags: flags(false, false, false) }
                : p
        );

        const second = await attack(fight(rested), swing('a', 'b'));

        expect(stateOf(second.participants, 'b')).toEqual({
            flags: flags(false, false, true),
            strikeBacks: 2,
            effects: [],
        });
    });

    it.each([
        ['gives it back after the strike that raised it', 2, false],
        ['leaves it after an earlier strike', 1, true],
    ])('%s', (_, used, stillSpent) => {
        const owner = fighter({
            id: 'b',
            flags: { hasUsedReaction: true },
            data: { strikeBacks: used },
        });

        const out = refundStrike(
            [owner],
            {
                ownerId: 'b',
                abilityKey: riposte.key,
                ability: riposte,
                counted: true,
                allowed: 2,
            } as never,
            rules
        );

        expect(stateOf(out, 'b')).toEqual({
            flags: flags(false, false, stillSpent),
            strikeBacks: used - 1,
            effects: [],
        });
    });
});

describe('slow: the action or the bonus action', () => {
    const slowed = () =>
        fighter({
            id: 'a',
            abilities: [HIT, QUICK],
            data: {
                pendingExtraActions: 2,
                activeEffects: [marked(EffectMarker.ACTION_OR_BONUS, 'slow')],
            },
        });

    it('spending the action takes the bonus action and the pool', async () => {
        const out = await useAction(fight([slowed()]), use('a', HIT.key));

        const state = stateOf(out.participants, 'a');

        expect(state.flags).toEqual(flags(false, true, false));
        expect(state.pool).toBe(0);
    });

    it('spending the bonus action takes the action and the pool', async () => {
        const out = await useBonus(fight([slowed()]), use('a', QUICK.key));

        const state = stateOf(out.participants, 'a');

        expect(state.flags).toEqual(flags(true, true, false));
        expect(state.pool).toBe(0);
    });
});
