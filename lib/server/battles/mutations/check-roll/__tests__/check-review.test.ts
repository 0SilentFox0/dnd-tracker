import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { creature, withData, world } from './world';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { createAddParticipantMutation } from '@/lib/server/battles/mutations/add-participant/add-participant-mutation';
import { createStartMutation } from '@/lib/server/battles/mutations/start/start-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Ability } from '@/lib/utils/abilities/schema';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattlePlan } from '@/types/battle/plan';

vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: vi.fn(async () => 'uk'),
}));

type Effects = Ability['effects'];

const ability = (
    trigger: object,
    effects: object[],
    id = 'a',
    source = 's1'
) =>
    resolved(
        {
            id,
            trigger: trigger as Ability['trigger'],
            effects: effects as Effects,
        },
        { id: source }
    );

const checkOf = (failure: object[]) => ({
    kind: 'check',
    dice: '1d10',
    atLeast: 11,
    success: [],
    failure,
});

const withAbilities = (
    p: BattleParticipant,
    ...abilities: ReturnType<typeof ability>[]
) => withData(p, { resolvedAbilities: abilities });

const unit = (id: string, enemy = false) =>
    creature(id, { enemy, player: enemy ? undefined : `u-${id}` });

const halt = { kind: 'forcedAction', action: 'halt', duration: 1 };

const temp = ability(
    { event: 'turnStart' },
    [{ kind: 'tempHp', amount: 3 }],
    't'
);

const openOf = (w: ReturnType<typeof world>, id: string) =>
    openChecksOf(w.get(id));

/** Every open check of the battle, failed */
const failAll = (w: ReturnType<typeof world>) =>
    w.roll(
        w
            .loaded()
            .participants.flatMap((p) =>
                openChecksOf(p).map(
                    (c): [string, string, number[]] => [
                        p.basicInfo.id,
                        c.id,
                        [1],
                    ]
                )
            )
    );

describe('check ids', () => {
    const long = ability(
        { event: 'turnStart' },
        [checkOf([halt])],
        'dark-elves-blood-sacrifice-advanced',
        'unit-cuid-clh3k2j9d0000abcd1234efgh'
    );

    it('accepts the id of an ability with a long key', async () => {
        const w = world([
            unit('hero'),
            withAbilities(unit('gob', true), long),
        ]);

        await w.send('next-turn');

        expect((await failAll(w)).status).toBe(200);
    });

    it('never gives an id again within a battle', async () => {
        const w = world([
            withAbilities(unit('hero'), long),
            unit('gob', true),
        ]);

        const fire = () =>
            runAbilities(
                w.loaded().participants,
                { type: 'turnStart', actorId: 'hero' },
                { round: 1, rng: Math.random, rules: DEFAULT_RULES }
            ).participants[0].battleData.pendingChecks!;

        const [first] = fire();

        const [second] = fire();

        expect(second.id).not.toBe(first.id);
        expect(first.id.length).toBeLessThanOrEqual(24);
    });
});

describe('several rolls in one request', () => {
    it('skips a check closed by an earlier roll of the same request', async () => {
        const wipe = ability({ event: 'turnStart' }, [
            checkOf([
                {
                    kind: 'dealDamage',
                    amount: 100,
                    damageType: 'psychic',
                    target: 'allAllies',
                },
            ]),
        ]);

        const w = world([
            unit('start'),
            withAbilities(unit('x', true), wipe),
            withAbilities(unit('y', true), wipe),
        ]);

        const run = runAbilities(
            w.loaded().participants,
            { type: 'turnStart', actorId: 'x' },
            { round: 1, rng: Math.random, rules: DEFAULT_RULES }
        );

        const both = runAbilities(
            run.participants,
            { type: 'turnStart', actorId: 'y' },
            { round: 1, rng: Math.random, rules: DEFAULT_RULES }
        );

        const next = world(both.participants);

        const res = await failAll(next);

        expect(res.status).toBe(200);
        expect(openOf(next, 'x')).toHaveLength(0);
        expect(openOf(next, 'y')).toHaveLength(0);
    });
});

describe('a participant sent to the reserve', () => {
    it('keeps no check, held turn or pause stamp', async () => {
        const w = world([
            unit('hero'),
            withAbilities(
                unit('gob', true),
                ability({ event: 'turnStart' }, [checkOf([halt])])
            ),
            unit('other'),
        ]);

        await w.send('next-turn');
        expect(openOf(w, 'gob')).toHaveLength(1);

        const res = await w.send(
            'participants.patch',
            { returnToReserve: true },
            'dm',
            'gob'
        );

        expect(res.status).toBe(200);

        const [gone] = w.loaded().pending;

        expect(gone.battleData).not.toHaveProperty('pendingChecks');
        expect(gone.battleData).not.toHaveProperty('turnResume');
        expect(gone.battleData).not.toHaveProperty('turnPausedAt');
    });
});

describe('a finished battle', () => {
    it('drops the queue, the held turn and the stamp', async () => {
        const w = world([
            unit('hero'),
            withAbilities(
                unit('gob', true),
                ability({ event: 'turnStart' }, [checkOf([halt])])
            ),
        ]);

        await w.send('next-turn');

        const res = await w.send('complete', { result: 'victory' });

        expect(res.status).toBe(200);

        const { battleData } = w.get('gob');

        expect(battleData.pendingChecks).toBeUndefined();
        expect(battleData.turnResume).toBeUndefined();
        expect(battleData.turnPausedAt).toBeUndefined();
    });
});

describe('a new participant at the current index', () => {
    const held = () =>
        world(
            [
                unit('hero'),
                withAbilities(
                    unit('gob', true),
                    ability({ event: 'turnStart' }, [checkOf([halt])])
                ),
            ],
            { round: 2 }
        );

    it('passes the turn after the failed check of an initiative reorder', async () => {
        const w = held();

        await w.send('initiative-reorder', { order: ['gob', 'hero'] });
        expect(openOf(w, 'gob')).toHaveLength(1);
        expect(w.scene().turnIndex).toBe(0);

        await failAll(w);

        expect(w.scene().turnIndex).toBe(1);
    });

    it('keeps the pause stamp when a reinforcement shifts the index', async () => {
        const startedAt = Date.now() - 60_000;

        const w = world([
            withData(unit('hero'), { turnPausedAt: startedAt }),
            withData(
                withAbilities(
                    unit('gob', true),
                    ability({ event: 'turnStart' }, [checkOf([halt])])
                ),
                {}
            ),
        ]);

        const fired = runAbilities(
            w.loaded().participants,
            { type: 'turnStart', actorId: 'gob' },
            { round: 1, rng: Math.random, rules: DEFAULT_RULES }
        );

        const before = world(fired.participants);

        const ctx = { ...before.loaded(), userId: 'dm', isDM: true };

        const newcomer = {
            ...unit('fast', true),
            abilities: {
                ...unit('fast').abilities,
                baseInitiative: 99,
                initiative: 99,
            },
        };

        const add = createAddParticipantMutation({
            loadCharacter: vi.fn(),
            loadUnit: vi.fn(async () => ({ id: 'u', campaignId: 'c1' })),
            loadRace: vi.fn(async () => null),
            fromUnit: vi.fn(async () => newcomer),
            fromCharacter: vi.fn(),
            buildContext: vi.fn(),
        } as unknown as Parameters<typeof createAddParticipantMutation>[0]);

        const out = await add(ctx, {
            sourceId: 'u',
            type: 'unit',
            side: ParticipantSide.ENEMY,
            quantity: 1,
        });

        expect(out.scene?.turnIndex).toBe(1);

        const settled = settleCheckPause(before.loaded(), out, Math.random);

        expect(settled.participants[1].battleData.turnPausedAt).toBe(startedAt);
    });
});

describe('a forced attack that opens a check', () => {
    const sword = {
        id: 'sw',
        name: 'sword',
        type: AttackType.MELEE,
        attackBonus: 30,
        damageDice: '1d4',
        damageType: 'slashing',
    };

    const attacked = () =>
        ability(
            { event: 'attack', phase: 'after', role: 'target' },
            [checkOf([halt])],
            'hurt'
        );

    const attackRandom = {
        kind: 'forcedAction',
        action: 'attackRandom',
        duration: 1,
    };

    const orc = (turnStart: object) =>
        withData(unit('orc', true), {
            attacks: [sword],
            resolvedAbilities: [
                ability({ event: 'turnStart' }, [turnStart], 'own'),
            ],
        });

    // a mid roll: no crit that would down the victim before it can answer
    beforeEach(() => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const setup = (forced: BattleParticipant) =>
        world([
            withAbilities(unit('hero'), attacked()),
            forced,
            withAbilities(unit('other'), attacked(), temp),
        ]);

    const expectHeld = async (w: ReturnType<typeof world>) => {
        expect(w.scene().turnIndex).toBe(1);
        expect(w.get('orc').battleData.turnResume).toBe('advance');
        expect(w.get('other').combatStats.tempHp ?? 0).toBe(0);

        await failAll(w);

        expect(w.scene().turnIndex).not.toBe(1);
    };

    it('holds the loop until the victim answers', async () => {
        const w = setup(orc(attackRandom));

        await w.send('next-turn');

        await expectHeld(w);
    });

    it('holds after the forced turn was resumed by a roll', async () => {
        const w = setup(orc(checkOf([attackRandom])));

        await w.send('next-turn');
        expect(openOf(w, 'orc')).toHaveLength(1);

        await w.roll([['orc', openOf(w, 'orc')[0].id, [1]]]);

        await expectHeld(w);
    });
});

describe('the start of a battle', () => {
    it('does not end by itself while plan items wait', async () => {
        const first = resolved(
            {
                trigger: { event: 'turnStart' },
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: 100,
                        damageType: 'fire',
                        target: 'allEnemies',
                    },
                    { ...halt, target: 'self' },
                ] as unknown as Effects,
            },
            { type: 'mechanic' }
        );

        const build = vi.fn(async () => ({
            order: fireFirstTurnMechanics(
                [withAbilities(unit('hero'), first), unit('gob', true)],
                { round: 1, rng: Math.random, rules: DEFAULT_RULES }
            ).participants,
            reserve: [],
            triggerLogEntries: [],
        }));

        const plan: BattlePlan = {
            triggers: [],
            state: {
                fired: {},
                pending: [{}] as unknown as BattlePlan['state']['pending'],
            },
        };

        const w = world([], { status: 'prepared' }, { plan, setup: [{}] as never });

        const out = await createStartMutation(
            build as unknown as Parameters<typeof createStartMutation>[0]
        )({ ...w.loaded(), userId: 'dm', isDM: true });

        expect(out.scene?.status).toBe('active');
    });
});
